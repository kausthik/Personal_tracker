// Run: node --test src/lib/weekly-rate.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { computeRates, dailySolved, daysToOvertake, isBehindTop, lateSolves, shiftDateKey, snapshotDateKey, solvedOn, withLive } from "./weekly-rate.ts";

const snap = (date: string, easy: number, medium: number, hard: number) => ({
  username: "a",
  date,
  easy,
  medium,
  hard,
  total: easy + medium + hard,
});

test("per-day rate over the window, per section and overall", () => {
  const [r] = computeRates(["a"], [snap("2026-10-17", 17, 10, 1), snap("2026-10-10", 10, 3, 1), snap("2026-10-12", 11, 4, 1)]);
  assert.deepEqual([r.easy, r.medium, r.hard, r.total], [1, 1, 0, 2]);
});

test("missing or single snapshot gives 0, drops never go negative", () => {
  const [none, drop] = computeRates(["x", "a"], [snap("2026-10-10", 5, 5, 5), snap("2026-10-11", 4, 5, 5)]);
  assert.equal(none.total, 0);
  assert.equal(drop.easy, 0);
});

test("date keys: a cron run up to 04:00 IST counts as the previous day", () => {
  assert.equal(snapshotDateKey(new Date("2026-10-17T18:20:00Z")), "2026-10-17"); // 23:50 IST, on time
  assert.equal(snapshotDateKey(new Date("2026-10-17T19:19:00Z")), "2026-10-17"); // 00:49 IST, latest Hobby run
  assert.equal(snapshotDateKey(new Date("2026-10-17T22:29:00Z")), "2026-10-17"); // 03:59 IST, end of the margin
  assert.equal(snapshotDateKey(new Date("2026-10-17T22:31:00Z")), "2026-10-18"); // 04:01 IST is the next day
  assert.equal(shiftDateKey("2026-10-03", -7), "2026-09-26");
});

test("live counts replace today's snapshot and skip failed (zero) fetches", () => {
  const rows = withLive([snap("2026-10-10", 10, 0, 0), snap("2026-10-17", 99, 0, 0)], [{ ...snap("", 17, 0, 0), username: "a" }, { ...snap("", 0, 0, 0), username: "b" }], "2026-10-17");
  assert.deepEqual(rows.map((r) => [r.username, r.date, r.total]), [["a", "2026-10-10", 10], ["a", "2026-10-17", 17]]);
  assert.equal(computeRates(["a"], rows)[0].total, 1);
});

test("daily = live total minus yesterday's snapshot, else calendar count", () => {
  const live = [{ username: "a", total: 30, daily: 9 }, { username: "x", total: 5, daily: 2 }];
  assert.deepEqual(dailySolved(live, [snap("2026-10-16", 20, 7, 0)]).map((u) => u.daily), [3, 2]);
});

test("days to overtake the leader at current rates", () => {
  assert.equal(daysToOvertake(100, 1, 90, 3), 6); // needs 11 more, closes 2/day
  assert.equal(daysToOvertake(100, 2, 90, 2), null); // same pace never catches up
  assert.equal(daysToOvertake(100, 3, 90, 1), null);
});

test("solvedOn: difference from the latest earlier snapshot, even after a missed night", () => {
  const mine = [snap("2026-12-15", 10, 5, 1), snap("2026-12-17", 12, 6, 2)];
  assert.deepEqual(solvedOn(mine, "2026-12-17"), { easy: 2, medium: 1, hard: 1 });
  assert.deepEqual(solvedOn(mine, "2026-12-16"), { easy: 0, medium: 0, hard: 0 });
  assert.deepEqual(solvedOn(mine, "2026-12-15"), { easy: 0, medium: 0, hard: 0 });
});

test("isBehindTop: only the slower user is behind; ties and missing data are not", () => {
  const rows = [
    snap("2026-12-15", 10, 0, 0), snap("2026-12-17", 14, 0, 0),
    { ...snap("2026-12-15", 50, 0, 0), username: "b" }, { ...snap("2026-12-17", 52, 0, 0), username: "b" },
  ];
  assert.equal(isBehindTop(rows, "a", "2026-12-17"), false);
  assert.equal(isBehindTop(rows, "b", "2026-12-17"), true);
  assert.equal(isBehindTop(rows, "b", "2026-12-15"), false);
  assert.equal(isBehindTop(rows, "missing", "2026-12-17"), false);
});

test("late solves go to the snapshot saved after they were accepted; repeats never move", () => {
  const at = (iso: string) => Date.parse(iso);
  // 19 Dec snapshot saved 00:50 IST on the 20th; the one before it, 00:50 on the 19th
  const prev = { ...snap("2026-12-19", 260, 506, 78), savedAt: at("2026-12-19T19:20:00Z") };
  const since = at("2026-12-18T19:20:00Z");
  const sub = (slug: string, difficulty: "easy" | "medium" | "hard", iso: string) => ({ slug, difficulty, at: at(iso) });
  // easy at 17:45 on the 19th counted only on the 20th; the 20th's own medium stays there
  const subs = [sub("m1", "medium", "2026-12-20T10:00:00Z"), sub("e1", "easy", "2026-12-19T12:15:00Z"), sub("old", "easy", "2026-12-10T10:00:00Z")];
  assert.deepEqual(lateSolves(prev, snap("", 261, 507, 78), subs, since), ["easy"]);
  // 00:30 IST on the 20th is before the 00:50 save, so it belongs to the 19th like an on-time solve
  assert.deepEqual(lateSolves(prev, snap("", 260, 507, 78), [sub("m2", "medium", "2026-12-19T19:00:00Z")], since), ["medium"]);
  // total did not rise (repeat): nothing moves
  assert.deepEqual(lateSolves(prev, snap("", 260, 506, 78), [sub("r", "easy", "2026-12-19T12:00:00Z")], since), []);
  // same problem accepted twice counts once; submissions before the earlier save are ignored
  const twice = [sub("h", "hard", "2026-12-19T12:00:00Z"), sub("h", "hard", "2026-12-19T11:00:00Z"), sub("old", "hard", "2026-12-01T10:00:00Z")];
  assert.deepEqual(lateSolves(prev, snap("", 260, 506, 80), twice, since), ["hard"]);
});
