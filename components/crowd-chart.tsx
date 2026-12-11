import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

export function CrowdChart({
  options,
  counts,
  answer,
  revealed,
  mine,
  emptyLabel = "No guesses on this clue yet",
  large = false,
}: {
  options: string[];
  counts: number[];
  answer: number;
  revealed: boolean;
  mine?: number | null;
  emptyLabel?: string;
  large?: boolean;
}) {
  const total = counts.reduce((a, b) => a + b, 0);
  const top = Math.max(0, ...counts);
  const pctOf = (n: number) => (total ? Math.round((n / total) * 100) : 0);
  const leaders = options.filter((_, i) => total > 0 && (counts[i] ?? 0) === top);

  // What a screen reader announces when the votes change.
  const summary =
    total === 0
      ? emptyLabel
      : revealed && answer >= 0
        ? `${options[answer]} was the answer. ${pctOf(counts[answer] ?? 0)}% of ${total} guesses picked it.`
        : leaders.length === 1
          ? `${leaders[0]} leads with ${pctOf(top)}% of ${total} guesses.`
          : `${leaders.join(" and ")} are tied at ${pctOf(top)}% of ${total} guesses.`;

  return (
    <div className={cn("flex flex-col", large ? "gap-5" : "gap-3")}>
      {options.map((label, i) => {
        const n = counts[i] ?? 0;
        const pct = pctOf(n);
        const isAnswer = revealed && i === answer;
        const leading = !revealed && total > 0 && n === top;
        const showTags = isAnswer || leading || mine === i;
        return (
          <div key={label} className="flex flex-col gap-1.5">
            <div className={cn("flex items-baseline justify-between gap-3", large ? "text-2xl" : "text-[15px]")}>
              <span className={cn("min-w-0 font-medium", isAnswer && "text-correct")}>{label}</span>
              <span className="shrink-0 tabular-nums text-ink-soft">{pct}%</span>
            </div>
            {showTags && (
              <div className="flex flex-wrap items-center gap-2">
                {isAnswer && (
                  <span
                    className={cn(
                      "inline-flex items-center gap-1 font-semibold uppercase tracking-wide text-correct",
                      large ? "text-sm" : "text-xs",
                    )}
                  >
                    <Check className={large ? "h-4 w-4" : "h-3.5 w-3.5"} strokeWidth={3} /> Answer
                  </span>
                )}
                {leading && (
                  <span className={cn("font-semibold uppercase tracking-wide text-signal-ink", large ? "text-sm" : "text-xs")}>
                    Leading
                  </span>
                )}
                {mine === i && (
                  <span className="whitespace-nowrap rounded-full bg-signal-soft px-2 py-0.5 text-xs font-semibold text-signal-ink">
                    Your pick
                  </span>
                )}
              </div>
            )}
            <div className={cn("w-full overflow-hidden rounded-full bg-line/70", large ? "h-7" : "h-2.5")} aria-hidden="true">
              <div
                className={cn(
                  "h-full w-full origin-left transition-transform duration-300 ease-out motion-reduce:transition-none",
                  isAnswer ? "bg-correct" : revealed ? "bg-ink-faint/50" : leading ? "bg-signal" : "bg-ink-faint",
                )}
                style={{ transform: `scaleX(${pct / 100})` }}
              />
            </div>
          </div>
        );
      })}
      <p className={cn("text-ink-soft", large ? "text-lg" : "text-sm")}>
        {total === 0 ? emptyLabel : `${total} ${total === 1 ? "guess" : "guesses"} on this clue`}
      </p>
      <p className="sr-only" aria-live="polite">
        {summary}
      </p>
    </div>
  );
}
