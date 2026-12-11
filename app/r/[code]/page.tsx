"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Check } from "lucide-react";
import { CrowdChart } from "@/components/crowd-chart";
import { ClueTimeline, ContextBar, Notice, Pill, disclaimer, usePageTitle } from "@/components/crowd-ui";
import { CLUE_COUNT, ensureUser, useRevealStats, useRoom, useSupabase } from "@/lib/crowd";
import { cn } from "@/lib/utils";

type SaveState = { choice: number; status: "saving" | "saved" | "failed" } | null;
type ClueAlert = { step: number; lastPick: number | null } | null;

function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export default function PlayerPage() {
  const code = String(useParams<{ code: string }>().code ?? "").toUpperCase();
  const supabase = useSupabase();
  const [userId, setUserId] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [mine, setMine] = useState<number | null>(null);
  const [save, setSave] = useState<SaveState>(null);
  const [alert, setAlert] = useState<ClueAlert>(null);
  usePageTitle(`Room ${code} · Crowd Dx`);

  useEffect(() => {
    ensureUser(supabase)
      .then((u) => setUserId(u.id))
      .catch((e) => setAuthError(e.message));
  }, [supabase]);

  const { state, room, kase, counts, players } = useRoom(supabase, code, { userId, role: "player" });
  const stats = useRevealStats(supabase, room, kase, userId);

  // Remember the pick from the clue before, so a new clue can offer "Keep it".
  const mineRef = useRef<number | null>(null);
  mineRef.current = mine;
  const lastRound = useRef<{ caseId: number; step: number } | null>(null);
  const scrolledFor = useRef(0);
  useEffect(() => {
    if (!room) return;
    const prev = lastRound.current;
    if (prev && prev.caseId === room.case_id && room.step > prev.step && !room.revealed) {
      setAlert({ step: room.step, lastPick: mineRef.current });
      try {
        navigator.vibrate?.(60);
      } catch {}
    } else {
      setAlert(null);
      scrolledFor.current = 0;
    }
    lastRound.current = { caseId: room.case_id, step: room.step };
  }, [room?.case_id, room?.step, room?.revealed]); // eslint-disable-line react-hooks/exhaustive-deps

  // Once the new clue has loaded, bring it into view.
  useEffect(() => {
    if (!alert || !kase || kase.clues.length < alert.step || scrolledFor.current === alert.step) return;
    scrolledFor.current = alert.step;
    document
      .getElementById(`clue-${alert.step}`)
      ?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "center" });
  }, [alert, kase]);

  // Load my existing vote for the live clue, so a refresh keeps "Your pick".
  useEffect(() => {
    if (!room || !userId) return;
    let current = true;
    setMine(null);
    setSave(null);
    supabase
      .from("guesses")
      .select("choice")
      .eq("room_code", room.code)
      .eq("case_id", room.case_id)
      .eq("step", room.step)
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data }) => {
        if (current && data) setMine(data.choice);
      });
    return () => {
      current = false;
    };
  }, [supabase, room?.code, room?.case_id, room?.step, userId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function vote(choice: number) {
    if (!room || !userId || room.revealed) return;
    const previous = mine;
    setMine(choice);
    setSave({ choice, status: "saving" });
    const { error } = await supabase
      .from("guesses")
      .upsert(
        { room_code: room.code, case_id: room.case_id, step: room.step, choice, user_id: userId },
        { onConflict: "room_code,case_id,step,user_id" },
      );
    if (error) {
      setMine(previous);
      setSave({ choice, status: "failed" });
    } else {
      setSave({ choice, status: "saved" });
      setAlert(null);
    }
  }

  if (authError) return <Notice title="We couldn't start your session">{authError}</Notice>;
  if (state.status === "loading" || !userId) return <Notice title="Joining the room…" />;
  if (state.status === "missing")
    return (
      <Notice title={`No room called ${code}`}>
        Check the code on the big screen. <Link href="/" className="font-semibold text-signal-ink underline">Try again</Link>
      </Notice>
    );
  if (state.status === "error") return <Notice title="Something went wrong">{state.message}</Notice>;
  if (!room || !kase) return <Notice title="Loading the case…" />;

  const revealed = room.revealed && kase.answer !== null;
  const correct = revealed && mine === kase.answer;
  const saving = save?.status === "saving";
  const others = Math.max(0, players - 1);

  return (
    <main className="min-h-dvh pb-12">
      <ContextBar>
        <Pill>Room {room.code}</Pill>
        {players > 0 && <Pill>{others === 0 ? "Just you so far" : `You and ${others} ${others === 1 ? "other" : "others"}`}</Pill>}
        <Pill tone={revealed ? "correct" : "signal"}>
          {revealed ? "Answer revealed" : `Clue ${room.step} of ${CLUE_COUNT}`}
        </Pill>
      </ContextBar>

      {alert && !revealed && mine === null && (
        <div className="sticky top-0 z-20 px-5 pt-3">
          <div
            role="status"
            className="mx-auto flex max-w-xl animate-drop-in flex-col gap-2 rounded-2xl bg-signal px-4 py-3 text-white shadow-lg motion-reduce:animate-none"
          >
            <p className="font-semibold">Clue {alert.step} is in. Pick again.</p>
            {alert.lastPick !== null && (
              <button
                type="button"
                onClick={() => vote(alert.lastPick!)}
                className="touch-manipulation self-start rounded-xl bg-white px-3 py-2 text-sm font-semibold text-signal-ink outline-none transition active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-signal motion-reduce:active:scale-100"
              >
                Keep {kase.options[alert.lastPick]}
              </button>
            )}
          </div>
        </div>
      )}

      <div className="mx-auto flex max-w-xl flex-col gap-8 px-5 pt-6">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold uppercase tracking-widest text-ink-faint">{kase.title}</p>
          <ClueTimeline kase={kase} step={room.step} revealed={revealed} />
        </div>

        {revealed ? (
          <section className="flex flex-col gap-4 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-line" aria-labelledby="result">
            <div className="flex flex-col gap-1">
              <h2 id="result" className="font-display text-2xl font-semibold">
                {mine === null ? "The answer" : correct ? "You got it." : "Not this time."}
              </h2>
              {correct && stats?.youFoundAt && <p className="text-ink-soft">You had it from clue {stats.youFoundAt}.</p>}
            </div>
            <p className="text-lg">
              <span className="font-semibold text-correct">{kase.options[kase.answer ?? 0]}</span>
            </p>
            <p className="text-ink-soft">{kase.teaching}</p>
            {stats && stats.total > 0 && (
              <p className="rounded-2xl bg-paper px-4 py-3 text-[15px]">
                <span className="font-semibold tabular-nums">
                  {stats.correct} of {stats.total}
                </span>{" "}
                got it.{" "}
                {stats.roomFoundAt ? `The room found it at clue ${stats.roomFoundAt}.` : "The room never settled on it."}
              </p>
            )}
            <CrowdChart options={kase.options} counts={counts} answer={kase.answer ?? -1} revealed mine={mine} />
          </section>
        ) : (
          <section className="flex flex-col gap-4" aria-labelledby="ask">
            <h2 id="ask" className="font-display text-2xl font-semibold" aria-live="polite">
              {saving ? "Saving your pick…" : mine === null ? "What's your diagnosis?" : "Locked in. You can change it until the next clue."}
            </h2>
            {alert && mine === null && alert.lastPick !== null && (
              <p className="-mt-2 text-sm text-ink-soft">
                Your last pick: <span className="font-semibold text-ink">{kase.options[alert.lastPick]}</span>
              </p>
            )}
            <div className="grid gap-2">
              {kase.options.map((label, i) => {
                const picked = mine === i;
                const failed = save?.choice === i && save.status === "failed";
                const savingThis = picked && save?.choice === i && save.status === "saving";
                return (
                  <button
                    key={label}
                    type="button"
                    onClick={() => vote(i)}
                    aria-pressed={picked}
                    className={cn(
                      "flex touch-manipulation items-center justify-between gap-3 rounded-2xl px-5 py-4 text-left text-[17px] font-medium outline-none ring-1 transition active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-signal motion-reduce:active:scale-100",
                      picked
                        ? "bg-signal text-white ring-signal"
                        : failed
                          ? "bg-white text-red-700 ring-2 ring-red-600"
                          : "bg-white ring-line hover:ring-ink-faint active:bg-signal-soft",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      {picked && !savingThis && <Check className="h-5 w-5 shrink-0" strokeWidth={3} aria-hidden="true" />}
                      {label}
                    </span>
                    {savingThis && <span className="shrink-0 text-sm font-semibold opacity-90">Saving…</span>}
                    {picked && !savingThis && <span className="shrink-0 text-sm font-semibold">Locked in</span>}
                    {failed && <span className="shrink-0 text-sm font-semibold">Didn&apos;t save. Tap to retry</span>}
                  </button>
                );
              })}
            </div>
            {save?.status === "failed" && (
              <p role="alert" className="text-sm text-red-700">
                Your pick didn&apos;t reach the room. Check your connection and tap it again.
              </p>
            )}
            {mine !== null && (
              <div className="rounded-3xl bg-white p-5 ring-1 ring-line">
                <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-ink-faint">The room right now</p>
                <CrowdChart options={kase.options} counts={counts} answer={kase.answer ?? -1} revealed={false} mine={mine} />
              </div>
            )}
          </section>
        )}

        <p className="text-xs text-ink-faint">{disclaimer}</p>
      </div>
    </main>
  );
}
