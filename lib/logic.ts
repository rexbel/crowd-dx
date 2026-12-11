// Pure game logic with no imports, so it can be unit-tested with Node's built-in test runner.

/** Accepts a bare code ("a4467") or a pasted room link (".../r/A4467"). */
export function parseRoomCode(input: string): { code: string } | { error: string } {
  const raw = input.trim();
  if (!raw) return { error: "Enter the 5-character code from the big screen." };
  const fromLink = raw.match(/\/r\/([A-Za-z0-9]{5})(?:[/?#]|$)/);
  if (fromLink) return { code: fromLink[1].toUpperCase() };
  const clean = raw.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  if (clean.length === 5) return { code: clean };
  return {
    error: `That code has ${clean.length} ${clean.length === 1 ? "character" : "characters"}. Room codes have 5, like A4467.`,
  };
}

export type RevealStats = {
  correct: number;
  total: number;
  /** First clue from which the answer led the room outright through the final clue, or null. */
  roomFoundAt: number | null;
  /** First clue from which this viewer picked the answer and never switched away, or null. */
  youFoundAt: number | null;
};

export type Guess = { user_id: string; step: number; choice: number };

/** Pure: turn every vote in a case into the reveal story. Exported for tests. */
export function computeRevealStats(guesses: Guess[], answer: number, finalStep: number, userId: string | null): RevealStats {
  const atFinal = guesses.filter((g) => g.step === finalStep);
  const correct = atFinal.filter((g) => g.choice === answer).length;

  // The room "found it" at the first clue from which the answer led outright at every later clue with votes.
  const answerLeads = (step: number) => {
    const tally = new Map<number, number>();
    for (const g of guesses) if (g.step === step) tally.set(g.choice, (tally.get(g.choice) ?? 0) + 1);
    if (tally.size === 0) return null; // no votes on this clue: no evidence either way
    const forAnswer = tally.get(answer) ?? 0;
    const bestOther = Math.max(0, ...[...tally].filter(([c]) => c !== answer).map(([, n]) => n));
    return forAnswer > bestOther;
  };
  let roomFoundAt: number | null = null;
  for (let step = finalStep; step >= 1; step--) {
    const leads = answerLeads(step);
    if (leads === null) continue;
    if (!leads) break;
    roomFoundAt = step;
  }

  let youFoundAt: number | null = null;
  if (userId) {
    const mine = guesses.filter((g) => g.user_id === userId).sort((a, b) => a.step - b.step);
    for (let i = 0; i < mine.length; i++) {
      if (mine.slice(i).every((g) => g.choice === answer)) {
        youFoundAt = mine[i].step;
        break;
      }
    }
  }
  return { correct, total: atFinal.length, roomFoundAt, youFoundAt };
}

