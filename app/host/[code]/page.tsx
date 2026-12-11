"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { CrowdChart } from "@/components/crowd-chart";
import { ClueTimeline, ContextBar, Notice, Pill, disclaimer } from "@/components/crowd-ui";
import { CLUE_COUNT, ensureUser, useCases, useRoom, useSupabase } from "@/lib/crowd";
import { cn } from "@/lib/utils";

export default function HostPage() {
  const code = String(useParams<{ code: string }>().code ?? "").toUpperCase();
  const supabase = useSupabase();
  const cases = useCases(supabase);
  const [userId, setUserId] = useState<string | null>(null);
  const [joinUrl, setJoinUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { state, room, kase, counts, setState } = useRoom(supabase, code);

  useEffect(() => {
    ensureUser(supabase).then((u) => setUserId(u.id), (e) => setError(e.message));
    setJoinUrl(`${window.location.origin}/r/${code}`);
  }, [supabase, code]);

  async function update(patch: { case_id?: number; step?: number; revealed?: boolean }, clearVotes = false) {
    if (!room) return;
    setBusy(true);
    setError(null);
    if (clearVotes) {
      const del = await supabase.from("guesses").delete().eq("room_code", room.code).eq("case_id", patch.case_id ?? room.case_id);
      if (del.error) {
        setError(del.error.message);
        setBusy(false);
        return;
      }
    }
    const { data, error } = await supabase
      .from("rooms")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("code", room.code)
      .select()
      .single();
    if (error) setError(error.message);
    else setState({ status: "ready", room: data });
    setBusy(false);
  }

  if (state.status === "loading" || !userId) return <Notice title="Opening the room…" />;
  if (state.status === "missing") return <Notice title={`No room called ${code}`} />;
  if (state.status === "error") return <Notice title="Something went wrong">{state.message}</Notice>;
  if (!room || !kase) return <Notice title="Loading the case…" />;
  if (room.host_id !== userId)
    return (
      <Notice title="Only the host can run this room">
        You can still play along at <a className="font-semibold text-signal underline" href={`/r/${code}`}>/r/{code}</a>.
      </Notice>
    );

  const revealed = room.revealed && kase.answer !== null;
  const index = cases.findIndex((c) => c.id === kase.id);
  const nextCase = cases[(index + 1) % cases.length];
  const qr = `https://api.qrserver.com/v1/create-qr-code/?size=360x360&margin=0&data=${encodeURIComponent(joinUrl)}`;

  return (
    <main className="flex min-h-dvh flex-col">
      <ContextBar>
        <Pill>Case {index + 1} of {cases.length}</Pill>
        <Pill tone={revealed ? "correct" : "signal"}>
          {revealed ? "Answer revealed" : `Clue ${room.step} of ${CLUE_COUNT}`}
        </Pill>
        <Pill>You are hosting</Pill>
      </ContextBar>

      <div className="grid flex-1 gap-8 px-5 py-6 sm:px-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-12">
        <section className="flex flex-col gap-4">
          <p className="text-sm font-semibold uppercase tracking-widest text-ink-faint">{kase.title}</p>
          <ClueTimeline kase={kase} step={room.step} revealed={revealed} large />
          {revealed && (
            <div className="rounded-3xl bg-correct-soft p-6">
              <p className="font-display text-3xl font-semibold text-correct">{kase.options[kase.answer ?? 0]}</p>
              <p className="mt-2 text-xl text-ink">{kase.teaching}</p>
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
            <h2 className="mb-4 font-display text-2xl font-semibold">
              {revealed ? "How the room voted" : "The room's diagnosis, live"}
            </h2>
            <CrowdChart options={kase.options} counts={counts} answer={kase.answer ?? -1} revealed={revealed} large />
          </div>

          <div className="flex flex-wrap gap-2">
            {!revealed && room.step < CLUE_COUNT && (
              <HostButton primary disabled={busy} onClick={() => update({ step: room.step + 1 })}>
                Reveal clue {room.step + 1}
              </HostButton>
            )}
            {!revealed && (
              <HostButton primary={room.step === CLUE_COUNT} disabled={busy} onClick={() => update({ revealed: true })}>
                Reveal the answer
              </HostButton>
            )}
            {revealed && nextCase && (
              <HostButton primary disabled={busy} onClick={() => update({ case_id: nextCase.id, step: 1, revealed: false }, true)}>
                Next case: {nextCase.title}
              </HostButton>
            )}
            <HostButton disabled={busy} onClick={() => update({ step: 1, revealed: false }, true)}>
              Restart this case
            </HostButton>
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

function HostButton({
  primary,
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { primary?: boolean }) {
  return (
    <button
      {...props}
      className={cn(
        "rounded-xl px-5 py-3 font-semibold outline-none transition-opacity focus-visible:ring-2 focus-visible:ring-signal focus-visible:ring-offset-2 disabled:opacity-60",
        primary ? "bg-signal text-white hover:opacity-90" : "bg-white text-ink ring-1 ring-line hover:ring-ink-faint",
        className,
      )}
    />
  );
}
