// Run: node --test src/lib/money.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { moneySummary, moneyTotals, type MoneyEntry } from "./money.ts";

const entry = (kind: MoneyEntry["kind"], amount: number, day: string, done = false): MoneyEntry =>
  ({ id: String(Math.random()), kind, title: "x", amount, done, day });

test("totals: account balances add up; ticked entries are settled; spending splits into today and this month", () => {
  const totals = moneyTotals(
    [
      entry("BALANCE", 4000, "2026-12-01"),
      entry("BALANCE", 1500.5, "2026-12-01"),
      entry("BORROWED", 500, "2027-01-01"),
      entry("BORROWED", 300, "2026-12-20", true), // paid back
      entry("EXPECTED", 1200, "2026-12-28"),
      entry("TO_BUY", 999.5, "2027-01-01"),
      entry("TO_BUY", 100, "2027-01-01", true), // bought
      entry("SPENT", 40, "2027-01-01"),
      entry("SPENT", 60, "2027-01-01"),
      entry("SPENT", 250, "2027-01-15"),
      entry("SPENT", 700, "2026-12-31"), // last month
    ],
    "2027-01-15"
  );

  assert.deepEqual(totals, { balance: 5500.5, borrowed: 500, expected: 1200, toBuy: 999.5, spentToday: 250, spentMonth: 350 });
});

test("summary: free money, daily average and how long the money lasts", () => {
  const totals = { balance: 20000, borrowed: 3000, expected: 5000, toBuy: 2000, spentToday: 100, spentMonth: 1500 };

  assert.deepEqual(moneySummary(totals, "2027-01-15"), { afterDebts: 17000, free: 20000, dailyAverage: 100, daysLeft: 170 });
  assert.equal(moneySummary({ ...totals, spentMonth: 0 }, "2027-01-15").daysLeft, null);
  assert.equal(moneySummary({ ...totals, borrowed: 30000 }, "2027-01-15").daysLeft, 0); // owes more than it has
});
