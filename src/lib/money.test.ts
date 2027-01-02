// Run: node --test src/lib/money.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { INCOME_PLANS, incomePlan, moneySummary, paidOutThisMonth, moneyTotals, type MoneyEntry } from "./money.ts";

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
      entry("INCOME", 30000, "2027-01-01"),
      entry("INCOME", 9000, "2026-12-01"), // last month
    ],
    "2027-01-15"
  );

  assert.deepEqual(totals, { balance: 5500.5, borrowed: 500, expected: 1200, toBuy: 999.5, spentToday: 250, spentMonth: 350, incomeMonth: 30000 });
});

test("summary: free money, daily average and how long the money lasts", () => {
  const totals = { balance: 20000, borrowed: 3000, expected: 5000, toBuy: 2000, spentToday: 100, spentMonth: 1500, incomeMonth: 0 };

  assert.deepEqual(moneySummary(totals, "2027-01-15"), { afterDebts: 17000, free: 20000, dailyAverage: 100, daysLeft: 170 });
  assert.equal(moneySummary({ ...totals, spentMonth: 0 }, "2027-01-15").daysLeft, null);
  assert.equal(moneySummary({ ...totals, borrowed: 30000 }, "2027-01-15").daysLeft, 0); // owes more than it has
});

test("income plan: each plan splits the whole rupee", () => {
  for (const rows of Object.values(INCOME_PLANS)) assert.equal(rows.reduce((t, r) => t + r.paise, 0), 100);
});

test("income plan: debt plan while owing, normal plan once clear", () => {
  const totals = { balance: 0, borrowed: 20000, expected: 0, toBuy: 0, spentToday: 0, spentMonth: 0, incomeMonth: 30000 };

  const debt = incomePlan(totals);
  assert.equal(debt.mode, "debt");
  assert.equal(debt.rows.find((r) => r.label === "Debt repayment")?.amount, 9000);
  assert.equal(debt.spendingBudget, 13500); // needs 12000 + wants 1500
  assert.equal(debt.debtMonths, 3); // 20000 / 9000 a month

  const normal = incomePlan({ ...totals, borrowed: 0 });
  assert.equal(normal.mode, "normal");
  assert.equal(normal.rows.find((r) => r.label === "Investing (SIP)")?.amount, 4500);
  assert.equal(normal.spendingBudget, 15000);
  assert.equal(normal.debtMonths, null);
  assert.equal(incomePlan({ ...totals, incomeMonth: 0 }).debtMonths, null); // no income yet
});

test("income plan: paid rows show what is left this month", () => {
  const totals = { balance: 0, borrowed: 0, expected: 0, toBuy: 0, spentToday: 0, spentMonth: 0, incomeMonth: 30000 };
  const paid = paidOutThisMonth(
    [
      { ...entry("PAID_OUT", 3000, "2027-01-02"), title: "Family" },
      { ...entry("PAID_OUT", 1000, "2027-01-10"), title: "Family" },
      { ...entry("PAID_OUT", 4500, "2026-12-02"), title: "Family" }, // last month
    ],
    "2027-01-15"
  );

  const family = incomePlan(totals, paid).rows.find((r) => r.label === "Family");
  assert.equal(family?.amount, 4500);
  assert.equal(family?.paid, 4000);
  assert.equal(family?.left, 500);
  assert.equal(family?.paidIds.length, 2);
  assert.equal(incomePlan(totals, paid).rows.find((r) => r.label === "Needs")?.pay, false);
});
