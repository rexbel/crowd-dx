import { cn } from "@/lib/utils";

export function CrowdChart({
  options,
  counts,
  answer,
  revealed,
  mine,
  large = false,
}: {
  options: string[];
  counts: number[];
  answer: number;
  revealed: boolean;
  mine?: number | null;
  large?: boolean;
}) {
  const total = counts.reduce((a, b) => a + b, 0);
  const top = Math.max(0, ...counts);

  return (
    <div className={cn("flex flex-col", large ? "gap-5" : "gap-3")}>
      {options.map((label, i) => {
        const n = counts[i] ?? 0;
        const pct = total ? Math.round((n / total) * 100) : 0;
        const isAnswer = revealed && i === answer;
        const leading = !revealed && total > 0 && n === top;
        return (
          <div key={label} className="flex flex-col gap-1.5">
            <div className={cn("flex items-baseline justify-between gap-3", large ? "text-2xl" : "text-[15px]")}>
              <span className={cn("font-medium", isAnswer && "text-correct")}>
                {label}
                {isAnswer && <span className="ml-2 text-sm font-semibold uppercase tracking-wide">Answer</span>}
                {mine === i && (
                  <span className="ml-2 whitespace-nowrap rounded-full bg-signal-soft px-2 py-0.5 text-xs font-semibold text-signal align-middle">
                    Your pick
                  </span>
                )}
              </span>
              <span className="tabular-nums text-ink-soft">{pct}%</span>
            </div>
            <div className={cn("w-full overflow-hidden rounded-full bg-line/70", large ? "h-7" : "h-2.5")}>
              <div
                className={cn(
                  "h-full rounded-full transition-[width] duration-700 ease-out",
                  isAnswer ? "bg-correct" : revealed ? "bg-ink-faint/50" : leading ? "bg-signal" : "bg-ink-faint",
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
      <p className={cn("text-ink-soft", large ? "text-lg" : "text-sm")} aria-live="polite">
        {total === 0 ? "No guesses on this clue yet" : `${total} ${total === 1 ? "guess" : "guesses"} on this clue`}
      </p>
    </div>
  );
}
