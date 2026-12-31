// Run: node --test src/config/score-data.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { ACTIONS, averageScore, costliestMinus, isLive, missedDays, missMark, scoreBadge, scoresBefore, scoreDay, scoreDays, BADGE_MEANINGS, SCORE_BADGES, TAGLINES, taglineFor, type SavedDay } from "./score-data.ts";

const perfect = {
  revisions: 4, topics: 2, buildMarks: 10,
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

test("skipped habits turn blue, then red; excused days are passed over", () => {
  const day = (date: string, counts: Record<string, number>, excuse: SavedDay["excuse"] = "none"): SavedDay => ({ date, excuse, counts });
  const missed = missedDays([
    day("2026-12-14", { workout: 1, publicSpeaking: 1 }),
    day("2026-12-15", { workout: 1 }),
    day("2026-12-16", {}),
    day("2026-12-17", {}, "sick"),
    day("2026-12-18", {}),
  ]);
  assert.equal(missed.workout, 2);
  assert.equal(missed.publicSpeaking, 3);
  assert.equal(missed.revisions, 4);
  assert.equal(missed.scrolling, undefined); // minus points are never marked
  assert.equal(missed.projectHours, undefined); // retired actions are never marked

  assert.equal(missMark("workout", 1, false), "blue");
  assert.equal(missMark("workout", 2, false), "red");
  assert.equal(missMark("workout", 2, true), null);
  assert.equal(missMark("publicSpeaking", 8, false), null);
  assert.equal(missMark("publicSpeaking", 9, false), "blue");
  assert.equal(missMark("publicSpeaking", 10, false), "red");
});

test("a badge for every 10 points, with 100 in the last one", () => {
  assert.deepEqual(scoreBadge(0), { level: 0, name: "Fallen", range: "0–9" });
  assert.equal(scoreBadge(9.5).level, 0);
  assert.equal(scoreBadge(10).level, 1);
  assert.deepEqual(scoreBadge(57), { level: 5, name: "Warrior", range: "50–59" });
  assert.deepEqual(scoreBadge(100), { level: 9, name: "Legend", range: "90–100" });
});

test("badge averages use the days before, with unsaved days as 0", () => {
  const scored = (date: string, score: number | null, excuse: SavedDay["excuse"] = "none") => ({ date, excuse, counts: {}, score });
  // 15 Dec never saved, 16 Dec excused before any average
  const days = [scored("2026-12-14", 40), scored("2026-12-16", null, "sick"), scored("2026-12-17", 60)];
  assert.deepEqual(scoresBefore(days, "2026-12-18", 9), [40, 0, null, 60]);
  assert.deepEqual(scoresBefore(days, "2026-12-14", 9), []); // nothing before the trial
  assert.equal(scoresBefore([], "2027-01-30", 9).length, 9);
  assert.equal(scoresBefore([], "2027-01-30", 29).length, 29);
});

test("averages start fresh on the first of the 100 days", () => {
  const trial: SavedDay = { date: "2026-12-18", excuse: "none", counts: { workout: 1 } };
  const first: SavedDay = { date: "2026-12-19", excuse: "none", counts: { sleep: 1 } };
  const sick = (date: string): SavedDay => ({ date, excuse: "sick", counts: {} });

  assert.equal(scoreDays([trial, sick("2026-12-19")])[1].score, null);
  const scored = scoreDays([trial, first, sick("2026-12-20")]);
  assert.equal(scored[2].score, 5);
  assert.deepEqual(scoresBefore(scored, "2026-12-19", 9), []);
  assert.deepEqual(scoresBefore(scored, "2026-12-20", 9), [5]);
});

test("build marks are capped at 20; project hours still score on the days they were allowed", () => {
  assert.equal(scoreDay({ buildMarks: 35 }).score, 20);
  assert.equal(scoreDay({ projectHours: 2 }).score, 10);
  const hours = ACTIONS.find((a) => a.id === "projectHours")!;
  assert.equal(isLive(hours, "2026-12-21"), true);
  assert.equal(isLive(hours, "2026-12-22"), false);
});

test("taglines: one per day, cycling through every line", () => {
  assert.equal(taglineFor("2026-12-28"), taglineFor("2026-12-28"));
  const week = Array.from({ length: TAGLINES.length }, (_, i) => taglineFor(new Date(Date.UTC(2026, 11, 28 + i)).toISOString().slice(0, 10)));
  assert.equal(new Set(week).size, TAGLINES.length);
});

test("every badge has a meaning", () => {
  assert.equal(BADGE_MEANINGS.length, SCORE_BADGES.length);
});
