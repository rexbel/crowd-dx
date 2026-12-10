"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ContextBar, disclaimer } from "@/components/crowd-ui";
import { ensureUser, useSupabase } from "@/lib/crowd";

export default function Home() {
  const router = useRouter();
  const supabase = useSupabase();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function hostRoom() {
    setBusy(true);
    setError(null);
    try {
      await ensureUser(supabase);
      const { data, error } = await supabase.from("rooms").insert({}).select("code").single();
      if (error) throw error;
      router.push(`/host/${data.code}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not create a room. Try again.");
      setBusy(false);
    }
  }

  function join(e: React.FormEvent) {
    e.preventDefault();
    const clean = code.trim().toUpperCase();
    if (clean.length === 5) router.push(`/r/${clean}`);
    else setError("Room codes are 5 characters.");
  }

  return (
    <main className="min-h-dvh">
      <ContextBar />
      <section className="mx-auto flex max-w-xl flex-col gap-10 px-5 pb-16 pt-12 sm:pt-20">
        <div className="flex flex-col gap-4">
          <p className="text-sm font-semibold uppercase tracking-widest text-signal">A live group game</p>
          <h1 className="font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl">
            Can a whole room diagnose a mystery patient?
          </h1>
          <p className="text-lg text-ink-soft">
            The host reveals one clue at a time. Everyone guesses from their phone. Watch the room&apos;s answer shift
            live, then see who was right.
          </p>
        </div>

        <form onSubmit={join} className="flex flex-col gap-3 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-line">
          <label htmlFor="code" className="font-display text-xl font-semibold">
            Join a room
          </label>
          <div className="flex gap-2">
            <input
              id="code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="ABCDE"
              maxLength={5}
              autoCapitalize="characters"
              autoComplete="off"
              className="min-w-0 flex-1 rounded-xl border border-line bg-paper px-4 py-3 font-display text-xl uppercase tracking-[0.3em] outline-none focus-visible:ring-2 focus-visible:ring-signal"
            />
            <button
              type="submit"
              className="rounded-xl bg-ink px-5 py-3 font-semibold text-white outline-none focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2"
            >
              Join
            </button>
          </div>
        </form>

        <div className="flex flex-col gap-2">
          <button
            onClick={hostRoom}
            disabled={busy}
            className="rounded-xl bg-signal px-5 py-3.5 font-semibold text-white outline-none transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2 disabled:opacity-60"
          >
            {busy ? "Opening your room…" : "Host a room"}
          </button>
          <p className="text-sm text-ink-soft">
            You get your own host session and a room code. Only you can advance clues or reveal the answer.
          </p>
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-white p-3 text-sm text-red-700 ring-1 ring-red-200">
            {error}
          </p>
        )}

        <p className="text-xs text-ink-faint">{disclaimer}</p>
      </section>
    </main>
  );
}
