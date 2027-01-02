import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatRupees, incomePlan, moneyTotals, paidOutThisMonth } from "@/src/lib/money";
import PlanPay from "@/src/components/money/plan-pay";

type Props = {
  totals: ReturnType<typeof moneyTotals>;
  paid: ReturnType<typeof paidOutThisMonth>;
  accounts: { id: string; title: string }[];
};

export default function IncomePlan({ totals, paid, accounts }: Props) {
  const plan = incomePlan(totals, paid);
  const overBudget = totals.incomeMonth > 0 && totals.spentMonth > plan.spendingBudget;

  return (
    <Card className="gap-0 rounded-2xl border border-border/70 bg-card py-0 shadow-xs ring-0">
      <CardHeader className="space-y-1 px-5 pt-5 pb-3 sm:px-6">
        <div className="flex items-baseline justify-between gap-3">
          <CardTitle className="text-base font-semibold">
            Where this month&apos;s income goes
          </CardTitle>
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-xs font-semibold",
              plan.mode === "debt"
                ? "bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300"
                : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
            )}
          >
            {plan.mode === "debt" ? "Debt plan" : "Normal plan"}
          </span>
        </div>
        <CardDescription className="text-xs">
          {plan.mode === "debt"
            ? `You owe ${formatRupees(totals.borrowed)}, so investing is paused and 30 paise of every rupee clears debt. Once it's cleared, the normal plan starts.`
            : "No debt. Move Family, SIP and Emergency out on the day your income comes, then spend the rest."}{" "}
          Tick a row when you have paid it; it comes off the account you choose.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4 px-5 pb-5 sm:px-6">
        {totals.incomeMonth === 0 && (
          <p className="text-sm text-muted-foreground">Add this month&apos;s income below to see the split in rupees.</p>
        )}

        <ul className="divide-y divide-border/60">
          {plan.rows.map((row) => (
            <li key={row.label} className="flex items-start justify-between gap-3 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">
                  {row.label} <span className="text-xs text-muted-foreground">· {row.paise} paise</span>
                </p>
                <p className="text-xs text-muted-foreground">{row.note}</p>
                {row.pay && row.paid > 0 && (
                  <p className={cn("text-xs font-medium", row.left > 0 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400")}>
                    Paid {formatRupees(row.paid)}
                    {row.left > 0 && ` · ${formatRupees(row.left)} left`}
                  </p>
                )}
              </div>
              <span className="text-sm font-semibold tabular-nums">{formatRupees(row.amount)}</span>
              {row.pay && (
                <PlanPay label={row.label} left={row.left} paid={row.paid} paidIds={row.paidIds} accounts={accounts} />
              )}
            </li>
          ))}
        </ul>

        <dl className="grid grid-cols-2 gap-3">
          <div className="rounded-xl bg-muted/50 px-3 py-2">
            <dt className="text-[11px] text-muted-foreground">Spent vs needs + wants budget</dt>
            <dd className={cn("text-sm font-semibold tabular-nums", overBudget && "text-red-600 dark:text-red-400")}>
              {formatRupees(totals.spentMonth)} / {formatRupees(plan.spendingBudget)}
            </dd>
          </div>
          {plan.debtMonths !== null && (
            <div className="rounded-xl bg-muted/50 px-3 py-2">
              <dt className="text-[11px] text-muted-foreground">Debt-free at this pace</dt>
              <dd className="text-sm font-semibold tabular-nums">
                {plan.debtMonths} {plan.debtMonths === 1 ? "month" : "months"}
              </dd>
            </div>
          )}
        </dl>

        {plan.mode === "debt" && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400">
            Never pay only the credit card&apos;s minimum due. Never take a new loan to pay an old one.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
