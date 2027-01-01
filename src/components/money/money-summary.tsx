import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatRupees, moneySummary, moneyTotals } from "@/src/lib/money";

type Props = { totals: ReturnType<typeof moneyTotals>; summary: ReturnType<typeof moneySummary> };

export default function MoneySummary({ totals, summary }: Props) {
  const lines = [
    { sign: "", label: "Money I have", amount: totals.balance },
    { sign: "+", label: "Money to receive", amount: totals.expected },
    { sign: "−", label: "Money I owe", amount: totals.borrowed },
    { sign: "−", label: "Things to buy", amount: totals.toBuy },
  ];

  const stats = [
    { label: "After paying debts", value: formatRupees(summary.afterDebts), bad: summary.afterDebts < 0 },
    { label: "Spent today", value: formatRupees(totals.spentToday) },
    { label: "Spent this month", value: formatRupees(totals.spentMonth) },
    { label: "Daily average this month", value: formatRupees(summary.dailyAverage) },
    {
      label: "Money lasts at this pace",
      value: summary.daysLeft === null ? "–" : `${summary.daysLeft} days`,
      bad: summary.daysLeft !== null && summary.daysLeft < 30,
    },
  ];

  return (
    <Card className="gap-0 rounded-2xl border border-border/70 bg-card py-0 shadow-xs ring-0">
      <CardHeader className="px-5 pt-5 pb-3 sm:px-6">
        <CardTitle className="text-base font-semibold">Summary</CardTitle>
      </CardHeader>

      <CardContent className="grid gap-6 px-5 pb-5 sm:px-6 md:grid-cols-2">
        <dl className="space-y-1.5 text-sm">
          {lines.map(({ sign, label, amount }) => (
            <div key={label} className="flex justify-between gap-3">
              <dt className="text-muted-foreground">
                <span className="inline-block w-4 font-semibold">{sign}</span>
                {label}
              </dt>
              <dd className="tabular-nums">{formatRupees(amount)}</dd>
            </div>
          ))}
          <div className="flex justify-between gap-3 border-t border-border/70 pt-2 text-base font-semibold">
            <dt>
              <span className="inline-block w-4">=</span>Free money
            </dt>
            <dd
              className={cn(
                "tabular-nums",
                summary.free < 0 ? "text-red-600 dark:text-red-400" : "text-emerald-600 dark:text-emerald-400"
              )}
            >
              {formatRupees(summary.free)}
            </dd>
          </div>
        </dl>

        <dl className="grid grid-cols-2 gap-3">
          {stats.map(({ label, value, bad }) => (
            <div key={label} className="rounded-xl bg-muted/50 px-3 py-2">
              <dt className="text-[11px] text-muted-foreground">{label}</dt>
              <dd className={cn("text-sm font-semibold tabular-nums", bad && "text-red-600 dark:text-red-400")}>{value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
