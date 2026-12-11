"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CrowdChart } from "@/components/crowd-chart";
import { ContextBar, disclaimer } from "@/components/crowd-ui";
import { ensureUser, useSupabase } from "@/lib/crowd";
import { cn } from "@/lib/utils";
import { parseRoomCode } from "@/lib/logic";

// A made-up round that matches none of the playable cases, so it can't spoil a game.
const example = {
  opener: "A hiker wakes up at 3,800 meters with a pounding headache and nausea.",
  clue: "She flew in yesterday and climbed 1,200 meters in one day.",
  options: ["Migraine", "Food poisoning", "Altitude sickness", "Dehydration", "Concussion"],
  counts: [2, 1, 9, 1, 0],
};

export default function Home() {
  const router = useRouter();
  const supabase = useSupabase();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [hostError, setHostError] = useState<string | null>(null);

  async function hostRoom() {
    setBusy(true);
    setHostError(null);
    try {
      await ensureUser(supabase);
      const { data, error } = await supabase.from("rooms").insert({}).select("code").single();
      if (error) throw error;
      router.push(`/host/${data.code}`);
    } catch (e) {
      setHostError(e instanceof Error ? `Couldn't open a room: ${e.message}. Try again.` : "Couldn't open a room. Try again.");
      setBusy(false);
    }
  }

  function join(e: React.FormEvent) {
    e.preventDefault();
    const result = parseRoomCode(code);
    if ("code" in result) router.push(`/r/${result.code}`);
    else setJoinError(result.error);
  }

  return (
    <main className="min-h-dvh">
      <ContextBar />
      <div className="mx-auto grid max-w-xl gap-12 px-5 pb-16 pt-12 sm:pt-20 lg:max-w-6xl lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start lg:gap-16">
        <section className="flex flex-col gap-10">
          <div className="flex flex-col gap-4">
            <p className="text-sm font-semibold uppercase tracking-widest text-signal-ink">A live group game</p>
            <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
              Can a whole room diagnose a mystery patient?
            </h1>
            <p className="text-lg text-ink-soft">
              The host reveals one clue at a time. Everyone guesses from their phone. Watch the room&apos;s answer shift live,
              then see who was right.
            </p>
          </div>

          <form onSubmit={join} noValidate className="flex flex-col gap-3 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-line">
            <label htmlFor="code" className="font-display text-xl font-semibold">
              Join a room
            </label>
            <div className="flex gap-2">
              <input
                id="code"
                value={code}
                onChange={(e) => {
                  setCode(e.target.value);
                  if (joinError) setJoinError(null);
                }}
                onBlur={() => {
                  if (code.trim()) {
                    const r = parseRoomCode(code);
                    if ("error" in r) setJoinError(r.error);
                  }
                }}
                placeholder="A4467"
                autoCapitalize="characters"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={!!joinError}
                aria-describedby={joinError ? "code-error code-help" : "code-help"}
                className={cn(
                  "min-w-0 flex-1 rounded-xl border bg-paper px-4 py-3 font-display text-xl uppercase tracking-[0.3em] outline-none focus-visible:ring-2 focus-visible:ring-signal",
                  joinError ? "border-red-600 ring-2 ring-red-600/20" : "border-line",
                )}
              />
              <button
                type="submit"
                className="touch-manipulation rounded-xl bg-ink px-5 py-3 font-semibold text-white outline-none transition active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2 motion-reduce:active:scale-100"
              >
                Join
              </button>
            </div>
            {joinError && (
              <p id="code-error" role="alert" className="text-sm text-red-700">
                {joinError}
              </p>
            )}
            <p id="code-help" className="text-sm text-ink-soft">
              The 5-character code is on the big screen. You can also paste the room link.
            </p>
          </form>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={hostRoom}
              disabled={busy}
              className="touch-manipulation rounded-xl bg-signal px-5 py-3.5 font-semibold text-white outline-none transition hover:opacity-90 active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2 disabled:opacity-60 motion-reduce:active:scale-100"
            >
              {busy ? "Opening your room…" : "Host a room"}
            </button>
            <p className="text-sm text-ink-soft">
              You get your own host session and a room code. Only you can advance clues or reveal the answer.
            </p>
            {hostError && (
              <p role="alert" className="text-sm text-red-700">
                {hostError}
              </p>
            )}
          </div>

          <p className="text-xs text-ink-faint">{disclaimer}</p>
        </section>

        <aside aria-label="Example round" className="hidden flex-col gap-4 rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line lg:flex">
          <p className="text-xs font-semibold uppercase tracking-widest text-ink-faint">Example round, not live</p>
          <p className="font-display text-xl font-semibold leading-snug">{example.opener}</p>
          <p className="flex gap-3 rounded-2xl bg-paper p-3 text-[15px]">
            <span className="shrink-0 font-semibold text-signal-ink">Clue 2</span>
            {example.clue}
          </p>
          <CrowdChart options={example.options} counts={example.counts} answer={-1} revealed={false} />
        </aside>
      </div>
    </main>
  );
}
