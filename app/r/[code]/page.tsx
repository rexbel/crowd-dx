"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { CrowdChart } from "@/components/crowd-chart";
import { ClueTimeline, ContextBar, Notice, Pill, disclaimer } from "@/components/crowd-ui";
import { CLUE_COUNT, ensureUser, useCases, useRoom, useSupabase } from "@/lib/crowd";
import { cn } from "@/lib/utils";

export default function PlayerPage() {
  const code = String(useParams<{ code: string }>().code ?? "").toUpperCase();
  const supabase = useSupabase();
  const cases = useCases(supabase);
  const [userId, setUserId] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [mine, setMine] = useState<number | null>(null);
  const [voteError, setVoteError] = useState<string | null>(null);

  useEffect(() => {
    ensureUser(supabase)
      .then((u) => setUserId(u.id))
      .catch((e) => setAuthError(e.message));
  }, [supabase]);

  const { state, room, kase, counts } = useRoom(supabase, code, cases);

  // Load my existing vote for the live clue, so a refresh keeps "Your pick".
  useEffect(() => {
    if (!room || !userId) return;
    setMine(null);
    supabase
      .from("guesses")
      .select("choice")
      .eq("room_code", room.code)
      .eq("case_id", room.case_id)
      .eq("step", room.step)
      .eq("user_id", userId)
      .maybeSingle()
      .then(({ data }) => setMine(data?.choice ?? null));
  }, [supabase, room?.code, room?.case_id, room?.step, userId]); // eslint-disable-line react-hooks/exhaustive-deps

  async function vote(choice: number) {
    if (!room || !userId || room.revealed) return;
    const previous = mine;
    setMine(choice);
    setVoteError(null);
    const { error } = await supabase
      .from("guesses")
      .upsert(
        { room_code: room.code, case_id: room.case_id, step: room.step, choice, user_id: userId },
        { onConflict: "room_code,case_id,step,user_id" },
      );
    if (error) {
      setMine(previous);
      setVoteError("Your guess didn't save. The host may have moved on. Try again.");
    }
  }

  if (authError) return <Notice title="We couldn't start your session">{authError}</Notice>;
  if (state.status === "loading" || !userId) return <Notice title="Joining the room…" />;
  if (state.status === "missing")
    return (
      <Notice title={`No room called ${code}`}>
        Check the code on the big screen. <Link href="/" className="font-semibold text-signal underline">Try again</Link>
      </Notice>
    );
  if (state.status === "error") return <Notice title="Something went wrong">{state.message}</Notice>;
  if (!room || !kase) return <Notice title="Loading the case…" />;

  const correct = room.revealed && mine === kase.answer;

  return (
    <main className="min-h-dvh pb-12">
      <ContextBar>
        <Pill>Room {room.code}</Pill>
        <Pill tone={room.revealed ? "correct" : "signal"}>
          {room.revealed ? "Answer revealed" : `Clue ${room.step} of ${CLUE_COUNT}`}
        </Pill>
      </ContextBar>

      <div className="mx-auto flex max-w-xl flex-col gap-8 px-5 pt-6">
        <div className="flex flex-col gap-1">
          <p className="text-sm font-semibold uppercase tracking-widest text-ink-faint">{kase.title}</p>
          <ClueTimeline kase={kase} step={room.step} revealed={room.revealed} />
        </div>

        {room.revealed ? (
          <section className="flex flex-col gap-4 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-line">
            <h2 className="font-display text-2xl font-semibold">
              {mine === null ? "The answer" : correct ? "You got it." : "Not this time."}
            </h2>
            <p className="text-lg">
              <span className="font-semibold text-correct">{kase.options[kase.answer]}</span>
            </p>
            <p className="text-ink-soft">{kase.teaching}</p>
            <CrowdChart options={kase.options} counts={counts} answer={kase.answer} revealed mine={mine} />
          </section>
        ) : (
          <section className="flex flex-col gap-4">
            <h2 className="font-display text-2xl font-semibold">
              {mine === null ? "What's your diagnosis?" : "Locked in. Change it any time before the next clue."}
            </h2>
            <div className="grid gap-2">
              {kase.options.map((label, i) => (
                <button
                  key={label}
                  onClick={() => vote(i)}
                  aria-pressed={mine === i}
                  className={cn(
                    "rounded-2xl px-5 py-4 text-left text-[17px] font-medium outline-none ring-1 transition focus-visible:ring-2 focus-visible:ring-signal",
                    mine === i ? "bg-signal text-white ring-signal" : "bg-white ring-line hover:ring-ink-faint",
                  )}
                >
                  {label}
                </button>
              ))}
            </div>
            {voteError && (
              <p role="alert" className="text-sm text-red-700">
                {voteError}
              </p>
            )}
            {mine !== null && (
              <div className="rounded-3xl bg-white p-5 ring-1 ring-line">
                <p className="mb-3 text-sm font-semibold uppercase tracking-widest text-ink-faint">The room right now</p>
                <CrowdChart options={kase.options} counts={counts} answer={kase.answer} revealed={false} mine={mine} />
              </div>
            )}
          </section>
        )}

        <p className="text-xs text-ink-faint">{disclaimer}</p>
      </div>
    </main>
  );
}
