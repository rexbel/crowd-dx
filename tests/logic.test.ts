import { test } from "node:test";
import assert from "node:assert/strict";
import { computeRevealStats, parseRoomCode, type Guess } from "../lib/logic.ts";

// Answer is choice 3. Clue 1: room leans panic (0). Clue 2: tie. Clue 3: room leads on 3.
const g = (user_id: string, step: number, choice: number): Guess => ({ user_id, step, choice });
const votes: Guess[] = [
  g("a", 1, 0), g("b", 1, 0), g("c", 1, 3),
  g("a", 2, 0), g("b", 2, 3), g("c", 2, 3), g("d", 2, 0),
  g("a", 3, 3), g("b", 3, 3), g("c", 3, 3), g("d", 3, 0),
];

test("counts correct guesses at the final clue", () => {
  const s = computeRevealStats(votes, 3, 3, null);
  assert.equal(s.correct, 3);
  assert.equal(s.total, 4);
});

test("the room finds it at the first clue where the answer leads outright, not on a tie", () => {
  assert.equal(computeRevealStats(votes, 3, 3, null).roomFoundAt, 3);
});

test("a player who held the answer from clue 1 had it from clue 1", () => {
  assert.equal(computeRevealStats(votes, 3, 3, "c").youFoundAt, 1);
});

test("a player who switched to the answer later had it from that clue", () => {
  assert.equal(computeRevealStats(votes, 3, 3, "b").youFoundAt, 2);
});

test("a player who ended on the wrong answer never had it", () => {
  assert.equal(computeRevealStats(votes, 3, 3, "d").youFoundAt, null);
});

test("a player who had it and then switched away does not get credit for the early clue", () => {
  const flip = [g("e", 1, 3), g("e", 2, 0), g("e", 3, 3)];
  assert.equal(computeRevealStats(flip, 3, 3, "e").youFoundAt, 3);
});

test("no votes means nothing to report", () => {
  assert.deepEqual(computeRevealStats([], 3, 4, "a"), { correct: 0, total: 0, roomFoundAt: null, youFoundAt: null });
});

test("room codes: bare, lowercase, spaced, and pasted links", () => {
  assert.deepEqual(parseRoomCode("a4467"), { code: "A4467" });
  assert.deepEqual(parseRoomCode(" A4 467 "), { code: "A4467" });
  assert.deepEqual(parseRoomCode("https://crowd-dx.vercel.app/r/a4467"), { code: "A4467" });
  assert.deepEqual(parseRoomCode("crowd-dx.vercel.app/r/A4467?x=1"), { code: "A4467" });
});

test("room codes: wrong lengths explain the fix", () => {
  assert.match((parseRoomCode("A44") as { error: string }).error, /has 3 characters/);
  assert.match((parseRoomCode("") as { error: string }).error, /5-character code/);
  assert.ok("error" in parseRoomCode("A44678"));
});

test("a lead the room gained and then lost does not count as finding it", () => {
  const lost = [g("a", 1, 3), g("b", 1, 3), g("a", 2, 0), g("b", 2, 0), g("c", 2, 3)];
  assert.equal(computeRevealStats(lost, 3, 2, null).roomFoundAt, null);
});

test("the room found it at the start of an unbroken lead, skipping clues with no votes", () => {
  const steady = [g("a", 1, 0), g("a", 2, 3), g("a", 4, 3)];
  assert.equal(computeRevealStats(steady, 3, 4, null).roomFoundAt, 2);
});
