// Money tracker: shared by server and client (no imports, so node --test can run it)

export const MONEY_KINDS = ["BALANCE", "BORROWED", "EXPECTED", "TO_BUY", "SPENT"] as const;
export type MoneyKind = (typeof MONEY_KINDS)[number];

// day = IST date the entry was added; accountId = the account it was paid from (spending, things bought);
// borrowId = the borrowed entry made when a thing was bought on credit
export type MoneyEntry = {
  id: string;
  kind: MoneyKind;
  title: string;
  amount: number;
  done: boolean;
  day: string;
  accountId?: string;
  borrowId?: string;
};

const sum = (entries: MoneyEntry[]) => entries.reduce((total, e) => total + e.amount, 0);

// Ticked entries are settled, so only unticked ones count
export function moneyTotals(entries: MoneyEntry[], today: string) {
  const open = (kind: MoneyKind) => sum(entries.filter((e) => e.kind === kind && !e.done));
  const spent = entries.filter((e) => e.kind === "SPENT");

  return {
    balance: sum(entries.filter((e) => e.kind === "BALANCE")),
    borrowed: open("BORROWED"),
    expected: open("EXPECTED"),
    toBuy: open("TO_BUY"),
    spentToday: sum(spent.filter((e) => e.day === today)),
    spentMonth: sum(spent.filter((e) => e.day.slice(0, 7) === today.slice(0, 7))),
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

const rupees = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });

export function formatRupees(amount: number) {
  return rupees.format(amount);
}
