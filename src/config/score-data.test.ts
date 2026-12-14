// Run: node --test src/config/score-data.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { averageScore, costliestMinus, scoreDay, scoreDays, type SavedDay } from "./score-data.ts";

const perfect = {
  revisions: 4, topics: 2, projectHours: 2,
  runKm: 5, workout: 1, sleep: 1,
  pages: 2, newPerson: 1, recording: 1, fear: 1,
};

test("a full day is exactly 100", () => {
  assert.deepEqual(scoreDay(perfect), { areas: { Study: 45, Body: 30, Confidence: 25 }, minus: 0, score: 100 });
});

test("the revision bonus needs the whole goal", () => {
  assert.equal(scoreDay({ revisions: 3 }).score, 15);
  assert.equal(scoreDay({ revisions: 4 }).score, 25);
});

test("each area and each action is capped", () => {
  assert.equal(scoreDay({ topics: 30 }).score, 45);
  assert.equal(scoreDay({ runKm: 12 }).score, 20);
  assert.equal(scoreDay({ pages: 10 }).score, 10);
  assert.equal(scoreDay({ jobApplications: 10 }).score, 6);
});

test("minus points come off the total, which stops at 0", () => {
  assert.equal(scoreDay({ ...perfect, scrolling: 2, outsideFood: 1 }).score, 85);
  assert.equal(scoreDay({ scrolling: 4 }).score, 0);
});

test("LeetCode and job applications use their own points", () => {
  assert.equal(scoreDay({ leetcodeEasy: 2, leetcodeMedium: 1, leetcodeHard: 1, jobApplications: 3 }).score, 16);
  assert.equal(scoreDay({ workout: 1, behindTop: 1 }).score, 5);
});

test("an excused day scores the average of the normal days before it", () => {
  const day = (date: string, excuse: SavedDay["excuse"], counts = {}): SavedDay => ({ date, excuse, counts });
  const days = scoreDays([
    day("2026-12-22", "travel"), // nothing to average yet
    day("2026-12-23", "none", { workout: 1 }),
    day("2026-12-24", "none", { workout: 1, sleep: 1, runKm: 5, outsideFood: 1 }),
    day("2026-12-25", "travel", { scrolling: 10 }),
    day("2026-12-26", "sick"),
  ]);
  assert.deepEqual(days.map((d) => d.score), [null, 10, 25, 18, 18]);
  assert.equal(averageScore(days), 18);
  assert.deepEqual(costliestMinus(days), { name: "Outside food", points: -5 });
  assert.equal(averageScore([]), null);
  assert.equal(costliestMinus([]), null);
});
