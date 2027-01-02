// Money tracker: shared by server and client (no imports, so node --test can run it)

export const MONEY_KINDS = ["BALANCE", "BORROWED", "EXPECTED", "TO_BUY", "SPENT", "INCOME", "PAID_OUT"] as const;
export type MoneyKind = (typeof MONEY_KINDS)[number];

// day = IST date the entry was added; accountId = the account it was paid from (spending, things bought)
// or paid into (income);
// borrowId = the borrowed entry made when a thing was bought on credit;
// incomeId = the income entry made when money to receive arrived; PAID_OUT = a plan row paid (title = row label)
export type MoneyEntry = {
  id: string;
  kind: MoneyKind;
  title: string;
  amount: number;
  done: boolean;
  day: string;
  accountId?: string;
  borrowId?: string;
  incomeId?: string;
};

const sum = (entries: MoneyEntry[]) => entries.reduce((total, e) => total + e.amount, 0);

// Ticked entries are settled, so only unticked ones count
export function moneyTotals(entries: MoneyEntry[], today: string) {
  const open = (kind: MoneyKind) => sum(entries.filter((e) => e.kind === kind && !e.done));
  const spent = entries.filter((e) => e.kind === "SPENT");
  const thisMonth = (e: MoneyEntry) => e.day.slice(0, 7) === today.slice(0, 7);

  return {
    balance: sum(entries.filter((e) => e.kind === "BALANCE")),
    borrowed: open("BORROWED"),
    expected: open("EXPECTED"),
    toBuy: open("TO_BUY"),
    spentToday: sum(spent.filter((e) => e.day === today)),
    spentMonth: sum(spent.filter(thisMonth)),
    incomeMonth: sum(entries.filter((e) => e.kind === "INCOME" && thisMonth(e))),
  };
}

// The maths behind the summary card
export function moneySummary(totals: ReturnType<typeof moneyTotals>, today: string) {
  const afterDebts = totals.balance - totals.borrowed;
  const dailyAverage = totals.spentMonth / Number(today.slice(8, 10)); // this month, today included

  return {
    afterDebts,
    free: afterDebts + totals.expected - totals.toBuy,
    dailyAverage,
    // How long the money left after debts lasts at this month's pace; null when nothing is spent yet
    daysLeft: dailyAverage > 0 ? Math.max(0, Math.floor(afterDebts / dailyAverage)) : null,
  };
}

// How every rupee earned is split, in paise. While any debt is open, the debt plan pauses investing and
// puts 30 paise on debt; once it is cleared the normal plan takes over.
export const INCOME_PLANS = {
  normal: [
    { label: "Needs", paise: 40, note: "Rent, food, bills, travel" },
    { label: "Family", paise: 15, note: "Send to Mummy and Papa", pay: true },
    { label: "Investing (SIP)", paise: 15, note: "Index fund, leave it for 10+ years", pay: true },
    { label: "Emergency fund", paise: 10, note: "Until it covers 6 months, then add this to investing", pay: true },
    { label: "Skills", paise: 10, note: "Courses, books, tools" },
    { label: "Wants", paise: 10, note: "Fun, eating out, shopping" },
  ],
  debt: [
    { label: "Needs", paise: 40, note: "Basics only, cut extras" },
    { label: "Debt repayment", paise: 30, note: "Highest interest first, then lower the amount left in Money I borrowed", pay: true },
    { label: "Family", paise: 10, note: "Small, but never skip it", pay: true },
    { label: "Emergency fund", paise: 10, note: "A small ₹10–20k buffer so you don't borrow again", pay: true },
    { label: "Skills", paise: 5, note: "Free or cheap resources" },
    { label: "Wants", paise: 5, note: "A little, so you stick to the plan" },
  ],
} as const;

// Plan rows paid this month (PAID_OUT entries), by row label: total paid and the entries, so a tick can be undone
export function paidOutThisMonth(entries: MoneyEntry[], today: string) {
  const paid: Record<string, { amount: number; ids: string[] }> = {};
  for (const e of entries) {
    if (e.kind !== "PAID_OUT" || e.day.slice(0, 7) !== today.slice(0, 7)) continue;
    paid[e.title] ??= { amount: 0, ids: [] };
    paid[e.title].amount += e.amount;
    paid[e.title].ids.push(e.id);
  }
  return paid;
}

// This month's income split by the plan that fits; pay rows carry what is already paid and what is left.
// debtMonths = months to clear the debt at that pace
export function incomePlan(totals: ReturnType<typeof moneyTotals>, paid: ReturnType<typeof paidOutThisMonth> = {}) {
  const mode = totals.borrowed > 0 ? "debt" : "normal";
  const rows = INCOME_PLANS[mode].map((row) => {
    const amount = (totals.incomeMonth * row.paise) / 100;
    const done = paid[row.label] ?? { amount: 0, ids: [] };
    return { pay: false, ...row, amount, paid: done.amount, paidIds: done.ids, left: Math.max(0, amount - done.amount) };
  });
  const spendingBudget = rows.filter((r) => r.label === "Needs" || r.label === "Wants").reduce((t, r) => t + r.amount, 0);
  const toDebt = rows.find((r) => r.label === "Debt repayment")?.amount ?? 0;

  return {
    mode,
    rows,
    spendingBudget, // what everyday spending should stay under this month
    debtMonths: mode === "debt" && toDebt > 0 ? Math.ceil(totals.borrowed / toDebt) : null,
  };
}

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

export function formatRupees(amount: number) {
  return rupees.format(amount);
}
