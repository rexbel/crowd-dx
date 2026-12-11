"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { computeRevealStats, type Guess, type RevealStats } from "@/lib/logic";

/** A room's case as the server releases it: only revealed clues, and the answer only after the reveal. */
export type Case = {
  id: number;
  title: string;
  opener: string;
  clues: string[];
  options: string[];
  answer: number | null;
  teaching: string | null;
};

export type CaseSummary = { id: number; title: string };

export type Room = {
  code: string;
  host_id: string;
  case_id: number;
  step: number;
  revealed: boolean;
};

export const CLUE_COUNT = 4;

/** Every visitor gets a Supabase Auth session; anonymous unless they already signed in. */
export async function ensureUser(supabase: SupabaseClient) {
  const { data } = await supabase.auth.getUser();
  if (data.user) return data.user;
  const { data: anon, error } = await supabase.auth.signInAnonymously();
  if (error) throw error;
  return anon.user!;
}

export function useSupabase() {
  return useMemo(() => createClient(), []);
}

export function useCases(supabase: SupabaseClient) {
  const [cases, setCases] = useState<CaseSummary[]>([]);
  useEffect(() => {
    supabase
      .from("cases")
      .select("id, title")
      .order("id")
      .then(({ data }) => setCases((data as CaseSummary[]) ?? []));
  }, [supabase]);
  return cases;
}

/** Ask the database for the room's case. It decides what this room is allowed to see. */
async function fetchRoomCase(supabase: SupabaseClient, room: Room): Promise<Case | null> {
  const rpc = await supabase.rpc("room_case", { p_code: room.code });
  if (!rpc.error && rpc.data) return rpc.data as Case;
  // Fallback for a database that has not been upgraded to room_case() yet.
  const { data } = await supabase.from("cases").select("*").eq("id", room.case_id).maybeSingle();
  if (!data) return null;
  return {
    id: data.id,
    title: data.title,
    opener: data.opener,
    options: data.options,
    clues: (data.clues as string[]).slice(0, room.step),
    answer: room.revealed ? data.answer : null,
    teaching: room.revealed ? data.teaching : null,
  };
}

type RoomState =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "error"; message: string }
  | { status: "ready"; room: Room };

/** Live room state, live vote counts for the current clue, and how many players are here (Realtime Presence). */
export function useRoom(
  supabase: SupabaseClient,
  code: string | null,
  viewer: { userId: string | null; role: "host" | "player" },
) {
  const [state, setState] = useState<RoomState>({ status: "loading" });
  const [counts, setCounts] = useState<number[]>([]);
  const [players, setPlayers] = useState(0);
  const [tick, setTick] = useState(0);
  const { userId, role } = viewer;

  const room = state.status === "ready" ? state.room : null;
  const [kase, setKase] = useState<Case | null>(null);
  const optionCount = kase?.options.length ?? 0;

  // Refetch the case whenever the host changes case, clue, or reveals the answer.
  useEffect(() => {
    if (!room) return;
    let current = true;
    fetchRoomCase(supabase, room).then((c) => {
      if (current && c) setKase(c);
    });
    return () => {
      current = false;
    };
  }, [supabase, room?.code, room?.case_id, room?.step, room?.revealed]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!code || !userId) return;
    // Room codes are 5 letters or digits; reject anything else before it reaches a query or filter.
    if (!/^[A-Z0-9]{5}$/.test(code)) {
      setState({ status: "missing" });
      return;
    }
    let active = true;
    supabase
      .from("rooms")
      .select("*")
      .eq("code", code)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error) setState({ status: "error", message: error.message });
        else if (!data) setState({ status: "missing" });
        else setState({ status: "ready", room: data as Room });
      });

    const channel = supabase.channel(`room-${code}`, { config: { presence: { key: userId } } });
    const countPlayers = () => {
      const present = channel.presenceState<{ role: string }>();
      setPlayers(Object.values(present).filter((metas) => metas.some((m) => m.role === "player")).length);
    };
    channel
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "rooms", filter: `code=eq.${code}` },
        (p) => setState({ status: "ready", room: p.new as Room }),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "guesses", filter: `room_code=eq.${code}` },
        () => setTick((t) => t + 1),
      )
      .on("presence", { event: "sync" }, countPlayers)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") channel.track({ role });
      });
    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [supabase, code, userId, role]);

  const loadCounts = useCallback(async () => {
    if (!room || !optionCount) return;
    const { data } = await supabase
      .from("guesses")
      .select("choice")
      .eq("room_code", room.code)
      .eq("case_id", room.case_id)
      .eq("step", room.step);
    const next = Array(optionCount).fill(0);
    for (const g of data ?? []) if (g.choice < optionCount) next[g.choice]++;
    setCounts(next);
  }, [supabase, room, optionCount]);

  useEffect(() => {
    loadCounts();
  }, [loadCounts, tick]);

  return { state, room, kase, counts, players, setState };
}

/** After the reveal, load every vote in the case once and summarise it. */
export function useRevealStats(supabase: SupabaseClient, room: Room | null, kase: Case | null, userId: string | null) {
  const [stats, setStats] = useState<RevealStats | null>(null);
  const answer = kase?.answer ?? null;
  useEffect(() => {
    setStats(null);
    if (!room || !room.revealed || answer === null) return;
    let current = true;
    supabase
      .from("guesses")
      .select("user_id, step, choice")
      .eq("room_code", room.code)
      .eq("case_id", room.case_id)
      .then(({ data }) => {
        if (current && data) setStats(computeRevealStats(data as Guess[], answer, room.step, userId));
      });
    return () => {
      current = false;
    };
  }, [supabase, room?.code, room?.case_id, room?.step, room?.revealed, answer, userId]); // eslint-disable-line react-hooks/exhaustive-deps
  return stats;
}
