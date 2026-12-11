"use client";

import { useEffect } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { LogoMark } from "@/components/logo";
import type { Case } from "@/lib/crowd";
import { CLUE_COUNT } from "@/lib/crowd";

export function Wordmark() {
  return (
    <Link href="/" className="flex items-center gap-2 font-display text-lg font-semibold tracking-tight">
      <LogoMark />
      <span>
        Crowd<span className="text-signal">Dx</span>
      </span>
    </Link>
  );
}

export function ContextBar({ children }: { children?: React.ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3 sm:px-8">
      <Wordmark />
      <div className="flex flex-wrap items-center gap-2 text-sm text-ink-soft">{children}</div>
    </header>
  );
}

export function Pill({ children, tone = "plain" }: { children: React.ReactNode; tone?: "plain" | "signal" | "correct" }) {
  return (
    <span
      className={cn(
        "rounded-full px-2.5 py-1 text-xs font-semibold",
        tone === "plain" && "bg-white text-ink-soft ring-1 ring-line",
        tone === "signal" && "bg-signal-soft text-signal-ink",
        tone === "correct" && "bg-correct-soft text-correct",
      )}
    >
      {children}
    </span>
  );
}

/** The case so far: the opener (the page heading) plus every clue revealed up to the current step. */
export function ClueTimeline({
  kase,
  step,
  revealed = false,
  large = false,
}: {
  kase: Case;
  step: number;
  revealed?: boolean;
  large?: boolean;
}) {
  return (
    <div className={cn("flex flex-col", large ? "gap-4" : "gap-3")}>
      <h1 className={cn("font-display font-semibold leading-snug", large ? "text-3xl" : "text-xl")}>{kase.opener}</h1>
      <ol className={cn("flex flex-col", large ? "gap-4" : "gap-3")} aria-label="Clues so far">
        {kase.clues.slice(0, step).map((clue, i) => {
          const latest = i === step - 1;
          return (
            <li
              key={i}
              id={`clue-${i + 1}`}
              className={cn(
                "flex scroll-mt-24 gap-3 rounded-2xl p-4 transition-colors",
                latest ? "bg-white shadow-sm ring-1 ring-signal/30" : "bg-white/60",
                large && "p-5",
              )}
            >
              <span
                className={cn(
                  "shrink-0 font-semibold tabular-nums",
                  latest ? "text-signal-ink" : "text-ink-faint",
                  large ? "text-xl" : "text-sm",
                )}
              >
                Clue {i + 1}
              </span>
              <span className={cn(large ? "text-2xl" : "text-[15px]")}>{clue}</span>
            </li>
          );
        })}
      </ol>
      {!revealed && step < CLUE_COUNT && (
        <p className={cn("px-4 text-ink-faint", large ? "text-xl" : "text-sm")}>
          {CLUE_COUNT - step} more {CLUE_COUNT - step === 1 ? "clue" : "clues"} to come
        </p>
      )}
    </div>
  );
}

/** Sets the browser tab title for the screen, e.g. "Room A4467 · Crowd Dx". */
export function usePageTitle(title: string) {
  useEffect(() => {
    const previous = document.title;
    document.title = title;
    return () => {
      document.title = previous;
    };
  }, [title]);
}

export function Notice({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-col gap-2 px-5 py-16 text-center">
      <h1 className="font-display text-2xl font-semibold">{title}</h1>
      {children && <div className="text-ink-soft">{children}</div>}
    </div>
  );
}

export const disclaimer = "Fictional patients for an educational game. Not medical advice.";
