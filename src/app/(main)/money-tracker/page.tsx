import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import MoneySection from "@/src/components/money/money-section";
import MoneySummary from "@/src/components/money/money-summary";
import IncomePlan from "@/src/components/money/income-plan";
import { getMoneyEntriesAction } from "@/src/actions/money.action";
import { formatRupees, MoneyKind, moneySummary, moneyTotals, paidOutThisMonth } from "@/src/lib/money";
import { istDateKey } from "@/src/lib/weekly-rate";

export default async function MoneyTrackerPage() {
  const entries = await getMoneyEntriesAction();
  const today = istDateKey();
  const totals = moneyTotals(entries, today);

  const of = (kind: MoneyKind) => entries.filter((e) => e.kind === kind);
  const accounts = of("BALANCE").map(({ id, title }) => ({ id, title }));

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <header className="space-y-3">
        <Link
          href="/"
          className="group inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" />
          Home
        </Link>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Money tracker</h1>
      </header>

      <MoneySummary totals={totals} summary={moneySummary(totals, today)} />

      <div className="grid gap-6 md:grid-cols-2">
        <IncomePlan totals={totals} paid={paidOutThisMonth(entries, today)} accounts={accounts} />
        <MoneySection
          kind="INCOME"
          accounts={accounts}
          entries={of("INCOME").filter((e) => e.day.slice(0, 7) === today.slice(0, 7))}
          summary={`Month ${formatRupees(totals.incomeMonth)}`}
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="md:col-span-2">
          <MoneySection kind="BALANCE" entries={of("BALANCE")} summary={`Total ${formatRupees(totals.balance)}`} />
        </div>
        <MoneySection kind="BORROWED" entries={of("BORROWED")} summary={`I owe ${formatRupees(totals.borrowed)}`} />
        <MoneySection kind="EXPECTED" entries={of("EXPECTED")} summary={`To come ${formatRupees(totals.expected)}`} />
        <MoneySection kind="TO_BUY" entries={of("TO_BUY")} accounts={accounts} summary={`Needed ${formatRupees(totals.toBuy)}`} />
        <MoneySection
          kind="SPENT"
          accounts={accounts}
          entries={of("SPENT").filter((e) => e.day.slice(0, 7) === today.slice(0, 7))}
          summary={`Today ${formatRupees(totals.spentToday)} · Month ${formatRupees(totals.spentMonth)}`}
        />
      </div>
    </main>
  );
}
