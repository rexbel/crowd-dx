"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { CrowdChart } from "@/components/crowd-chart";
import { ClueTimeline, ContextBar, Notice, Pill, disclaimer, usePageTitle } from "@/components/crowd-ui";
import { CLUE_COUNT, ensureUser, useCases, useRevealStats, useRoom, useSupabase } from "@/lib/crowd";
import { cn } from "@/lib/utils";

type Patch = { case_id?: number; step?: number; revealed?: boolean };

export default function HostPage() {
  const code = String(useParams<{ code: string }>().code ?? "").toUpperCase();
  const supabase = useSupabase();
  const cases = useCases(supabase);
  const [userId, setUserId] = useState<string | null>(null);
  const [joinUrl, setJoinUrl] = useState("");
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const restartRef = useRef<HTMLButtonElement>(null);
  usePageTitle(`Hosting ${code} · Crowd Dx`);

  const { state, room, kase, counts, players, setState } = useRoom(supabase, code, { userId, role: "host" });
  const stats = useRevealStats(supabase, room, kase, null);

  useEffect(() => {
    ensureUser(supabase).then((u) => setUserId(u.id), (e) => setError(e.message));
    setJoinUrl(`${window.location.origin}/r/${code}`);
  }, [supabase, code]);

  useEffect(() => {
    if (confirming) cancelRef.current?.focus();
  }, [confirming]);

  function closeConfirm() {
    setConfirming(false);
    // The Restart button is disabled while the question is open; return focus once it is enabled again.
    requestAnimationFrame(() => restartRef.current?.focus());
  }

  async function update(patch: Patch, label: string, clearVotes = false) {
    if (!room || busyLabel) return;
    setBusyLabel(label);
    setError(null);
    setConfirming(false);
    if (clearVotes) {
      const del = await supabase
        .from("guesses")
        .delete()
        .eq("room_code", room.code)
        .eq("case_id", patch.case_id ?? room.case_id);
      if (del.error) {
        setError(`Couldn't clear the votes: ${del.error.message}. Try again.`);
        setBusyLabel(null);
        return;
      }
    }
    const { data, error } = await supabase
      .from("rooms")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("code", room.code)
      .select()
      .single();
    if (error) setError(`That didn't go through: ${error.message}. Try again.`);
    else setState({ status: "ready", room: data });
    setBusyLabel(null);
  }

  const revealed = !!room && !!kase && room.revealed && kase.answer !== null;
  const canNextClue = !!room && !revealed && room.step < CLUE_COUNT;
  const nextClue = () => room && update({ step: room.step + 1 }, `Revealing clue ${room.step + 1}…`);
  const revealAnswer = () => update({ revealed: true }, "Revealing the answer…");

  // Presenter shortcuts. Clickers send PageDown or the right arrow.
  const isHost = !!room && room.host_id === userId;
  const keys = useRef({ isHost, canNextClue, revealed, nextClue, revealAnswer, busy: !!busyLabel, confirming });
  keys.current = { isHost, canNextClue, revealed, nextClue, revealAnswer, busy: !!busyLabel, confirming };
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const t = e.target as HTMLElement | null;
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || t?.closest("input, textarea, select, [contenteditable]")) return;
      const k = keys.current;
      if (!k.isHost || k.busy || k.confirming) return;
      const key = e.key.toLowerCase();
      if (key === "n" || key === "arrowright" || key === "pagedown") {
        e.preventDefault();
        if (k.canNextClue) k.nextClue();
        else if (!k.revealed) k.revealAnswer();
      } else if (key === "r" && !k.revealed) {
        e.preventDefault();
        k.revealAnswer();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  if (state.status === "loading" || !userId) return <Notice title="Opening the room…" />;
  if (state.status === "missing") return <Notice title={`No room called ${code}`} />;
  if (state.status === "error") return <Notice title="Something went wrong">{state.message}</Notice>;
  if (!room || !kase) return <Notice title="Loading the case…" />;
  if (room.host_id !== userId)
    return (
      <Notice title="Only the host can run this room">
        You can still play along at{" "}
        <a className="font-semibold text-signal-ink underline" href={`/r/${code}`}>
          /r/{code}
        </a>
        .
      </Notice>
    );

  const index = cases.findIndex((c) => c.id === kase.id);
  const nextCase = cases[(index + 1) % cases.length];
  const totalVotes = counts.reduce((a, b) => a + b, 0);
  const qr = `https://api.qrserver.com/v1/create-qr-code/?size=360x360&margin=0&data=${encodeURIComponent(joinUrl)}`;
  const playersLabel = `${players} ${players === 1 ? "player" : "players"} here`;

  return (
    <main className="flex min-h-dvh flex-col">
      <ContextBar>
        <Pill>
          Case {index + 1} of {cases.length}
        </Pill>
        <Pill tone={revealed ? "correct" : "signal"}>{revealed ? "Answer revealed" : `Clue ${room.step} of ${CLUE_COUNT}`}</Pill>
        <span className="inline-flex items-center gap-2 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-ink ring-1 ring-line">
          <span className="h-2 w-2 rounded-full bg-correct shadow-[0_0_0_3px_rgba(11,112,73,0.18)]" aria-hidden="true" />
          <span aria-live="polite">{playersLabel}</span>
        </span>
      </ContextBar>

      <div className="grid flex-1 gap-8 px-5 py-6 sm:px-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12">
        <section className="flex flex-col gap-4">
          <p className="text-sm font-semibold uppercase tracking-widest text-ink-faint">{kase.title}</p>
          <ClueTimeline kase={kase} step={room.step} revealed={revealed} large />
          {revealed && (
            <div className="flex flex-col gap-3 rounded-3xl bg-correct-soft p-6">
              {stats && stats.total > 0 && (
                <p className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                  <span className="font-display text-5xl font-bold tabular-nums">
                    {stats.correct} of {stats.total}
                  </span>
                  <span className="text-xl text-ink-soft">
                    got it.{" "}
                    {stats.roomFoundAt ? `The room found it at clue ${stats.roomFoundAt}.` : "The room never settled on it."}
                  </span>
                </p>
              )}
              <p className="font-display text-3xl font-semibold text-correct">{kase.options[kase.answer ?? 0]}</p>
              <p className="text-xl text-ink">{kase.teaching}</p>
            </div>
          )}
        </section>

        <section className="flex flex-col gap-6">
          <div className="flex items-center gap-5 rounded-3xl bg-white p-5 shadow-sm ring-1 ring-line">
            {joinUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr} alt={`QR code to join room ${code}`} width={132} height={132} className="rounded-lg" />
            )}
            <div className="flex flex-col gap-1">
              <p className="text-ink-soft">Scan to play, or go to</p>
              <p className="break-all font-semibold">{joinUrl.replace(/^https?:\/\//, "").replace(/\/r\/.*/, "")}</p>
              <p className="font-display text-4xl font-semibold tracking-[0.2em]">{code}</p>
            </div>
          </div>

          <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-line">
            <h2 className="mb-4 font-display text-2xl font-semibold">{revealed ? "How the room voted" : "The room's diagnosis, live"}</h2>
            <CrowdChart
              options={kase.options}
              counts={counts}
              answer={kase.answer ?? -1}
              revealed={revealed}
              emptyLabel={players > 0 ? `${playersLabel}. Waiting for the first guess.` : "Waiting for players to join."}
              large
            />
          </div>

          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap gap-2">
              {canNextClue && (
                <HostButton primary disabled={!!busyLabel} onClick={nextClue} shortcut="N">
                  Reveal clue {room.step + 1}
                </HostButton>
              )}
              {!revealed && (
                <HostButton primary={room.step === CLUE_COUNT} disabled={!!busyLabel} onClick={revealAnswer} shortcut="R">
                  Reveal the answer
                </HostButton>
              )}
              {revealed && nextCase && (
                <HostButton
                  primary
                  disabled={!!busyLabel}
                  onClick={() => update({ case_id: nextCase.id, step: 1, revealed: false }, "Loading the next case…", true)}
                >
                  Next case: {nextCase.title}
                </HostButton>
              )}
              <HostButton ref={restartRef} disabled={!!busyLabel || confirming} onClick={() => setConfirming(true)}>
                Restart this case
              </HostButton>
            </div>

            {confirming && (
              <div
                role="alertdialog"
                aria-labelledby="restart-q"
                onKeyDown={(e) => {
                  if (e.key === "Escape") closeConfirm();
                }}
                className="flex flex-col gap-3 rounded-2xl bg-white p-4 ring-1 ring-red-200">
                <p id="restart-q">
                  <span className="font-semibold">
                    {totalVotes > 0 ? `Clear ${totalVotes} ${totalVotes === 1 ? "vote" : "votes"} and restart this case?` : "Restart this case from clue 1?"}
                  </span>{" "}
                  <span className="text-ink-soft">Players stay in the room.</span>
                </p>
                <div className="flex flex-wrap gap-2">
                  <HostButton danger onClick={() => update({ step: 1, revealed: false }, "Restarting…", true)}>
                    Clear votes and restart
                  </HostButton>
                  <HostButton ref={cancelRef} onClick={closeConfirm}>
                    Cancel
                  </HostButton>
                </div>
              </div>
            )}

            <p className="text-sm text-ink-soft" aria-live="polite">
              {busyLabel ?? (
                <>
                  Shortcuts: <Kbd>N</Kbd> or a clicker for the next clue, <Kbd>R</Kbd> to reveal.
                </>
              )}
            </p>
          </div>
          {error && (
            <p role="alert" className="text-sm text-red-700">
              {error}
            </p>
          )}
          <p className="text-xs text-ink-faint">{disclaimer}</p>
        </section>
      </div>
    </main>
  );
}

function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <kbd className="rounded-md border border-b-2 border-line bg-white px-1.5 font-mono text-xs font-semibold text-ink-soft">{children}</kbd>
  );
}

type HostButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & {
  primary?: boolean;
  danger?: boolean;
  shortcut?: string;
  ref?: React.Ref<HTMLButtonElement>;
};

function HostButton({ primary, danger, shortcut, className, children, ...props }: HostButtonProps) {
  return (
    <button
      type="button"
      aria-keyshortcuts={shortcut}
      {...props}
      className={cn(
        "inline-flex touch-manipulation items-center gap-2 rounded-xl px-5 py-3 font-semibold outline-none transition active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:active:scale-100",
        danger
          ? "bg-red-700 text-white hover:bg-red-800"
          : primary
            ? "bg-signal text-white hover:opacity-90"
            : "bg-white text-ink ring-1 ring-line hover:ring-ink-faint",
        className,
      )}
    >
      {children}
      {shortcut && (
        <kbd
          className={cn(
            "rounded-md px-1.5 font-mono text-xs",
            primary ? "bg-white/20 text-white" : "border border-b-2 border-line bg-white text-ink-soft",
          )}
          aria-hidden="true"
        >
          {shortcut}
        </kbd>
      )}
    </button>
  );
}
