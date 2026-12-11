"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

export type Case = {
  id: number;
  title: string;
  opener: string;
  clues: string[];
  options: string[];
  answer: number;
  teaching: string;
};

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
  const [cases, setCases] = useState<Case[]>([]);
  useEffect(() => {
    supabase
      .from("cases")
      .select("*")
      .order("id")
      .then(({ data }) => setCases((data as Case[]) ?? []));
  }, [supabase]);
  return cases;
}

type RoomState =
  | { status: "loading" }
  | { status: "missing" }
  | { status: "error"; message: string }
  | { status: "ready"; room: Room };

/** Live room state plus live vote counts for the room's current clue. */
export function useRoom(supabase: SupabaseClient, code: string | null, cases: Case[]) {
  const [state, setState] = useState<RoomState>({ status: "loading" });
  const [counts, setCounts] = useState<number[]>([]);
  const [tick, setTick] = useState(0);

  const room = state.status === "ready" ? state.room : null;
  const kase = cases.find((c) => c.id === room?.case_id) ?? null;
  const optionCount = kase?.options.length ?? 0;

  useEffect(() => {
    if (!code) return;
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

    const channel = supabase
      .channel(`room-${code}`)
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
      .subscribe();
    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [supabase, code]);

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

  return { state, room, kase, counts, setState };
}
