"use client";

import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import {
  createMoneyEntryAction,
  deleteMoneyEntryAction,
  setMoneyEntryAmountAction,
  setMoneyEntryDoneAction,
} from "@/src/actions/money.action";
import { formatRupees, MoneyEntry, MoneyKind } from "@/src/lib/money";

// tick = what ticking an entry means; spending has none because the money is already gone
const SECTIONS: Record<
  Exclude<MoneyKind, "PAID_OUT">,
  {
    title: string;
    description: string;
    name: string;
    tick?: string;
    empty: string;
  }
> = {
  BALANCE: {
    title: "Money I have",
    description:
      "Your accounts. Change an amount and press Enter to update the balance.",
    name: "Account name",
    empty: "No accounts yet.",
  },
  BORROWED: {
    title: "Money I borrowed",
    description:
      "Tick it when you have paid it all back. Paid part of it? Change the amount to what's left and press Enter.",
    name: "From whom",
    tick: "paid back",
    empty: "You don't owe anyone.",
  },
  EXPECTED: {
    title: "Money to receive",
    description:
      "Money that should come to you but hasn't yet. Tick it when it arrives and choose the account: it's added to Income.",
    name: "From whom or what",
    tick: "received",
    empty: "Nothing pending.",
  },
  TO_BUY: {
    title: "Things to buy",
    description:
      "Tick it when you have bought it, then choose the account or credit it was paid with.",
    name: "Item",
    tick: "bought",
    empty: "Nothing on the list.",
  },
  SPENT: {
    title: "Everyday spending",
    description:
      "Log what you spend and the account it came from; that balance goes down. Shows this month.",
    name: "What you spent on",
    empty: "Nothing spent this month.",
  },
  INCOME: {
    title: "Income",
    description:
      "Log money you earn and the account it went into; that balance goes up. Shows this month.",
    name: "Source (salary, freelance…)",
    empty: "No income this month.",
  },
};

const shortDay = (day: string) =>
  new Date(day).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });

type Account = { id: string; title: string };

// CASH = spent without an account, so no balance changes
const CASH = "CASH";

export default function MoneySection({
  kind,
  entries,
  summary,
  accounts = [],
}: {
  kind: keyof typeof SECTIONS;
  entries: MoneyEntry[];
  summary: string;
  accounts?: Account[];
}) {
  const section = SECTIONS[kind];
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [picked, setPicked] = useState("");
  const [paying, setPaying] = useState<string | null>(null); // the thing to buy waiting for "paid with"
  const [isPending, startTransition] = useTransition();

  // First account until you pick one; falls back if the picked account was deleted
  const accountId =
    picked === CASH
      ? undefined
      : (accounts.find((a) => a.id === picked) ?? accounts[0])?.id;
  const accountName = (id?: string) => accounts.find((a) => a.id === id)?.title;

  const open = entries.filter((e) => !e.done);
  const done = entries.filter((e) => e.done);

  function run(action: () => Promise<void>, after?: () => void) {
    startTransition(async () => {
      try {
        await action();
        after?.();
      } catch (error) {
        toast.error(
          error instanceof Error ? error.message : "Something went wrong",
        );
      }
    });
  }

  function add(e: React.FormEvent) {
    e.preventDefault();
    run(
      () =>
        createMoneyEntryAction({
          kind,
          title,
          amount: Number(amount),
          accountId:
            kind === "SPENT" || kind === "INCOME" ? accountId : undefined,
        }),
      () => {
        setTitle("");
        setAmount("");
      },
    );
  }

  const row = (entry: MoneyEntry) => (
    <li
      key={entry.id}
      className="group rounded-xl px-3 py-2 transition-colors hover:bg-muted/50"
    >
      <div className="flex items-center gap-3">
        {section.tick && (
          <Checkbox
            checked={entry.done || paying === entry.id}
            disabled={isPending}
            onCheckedChange={(checked) =>
              (kind === "TO_BUY" || kind === "EXPECTED") && checked === true
                ? setPaying(entry.id)
                : run(() => setMoneyEntryDoneAction(entry.id, checked === true))
            }
            aria-label={`Mark ${entry.title} as ${entry.done ? "not " : ""}${section.tick}`}
          />
        )}
        <div className="min-w-0 flex-1">
          <p
            className={cn(
              "truncate text-sm font-medium",
              entry.done && "text-muted-foreground line-through",
            )}
          >
            {entry.title}
          </p>
          {kind !== "BALANCE" && (
            <p className="text-xs text-muted-foreground">
              {shortDay(entry.day)}
              {entry.accountId &&
                ` · ${kind === "INCOME" ? "into" : "from"} ${accountName(entry.accountId) ?? "a deleted account"}`}
              {entry.borrowId && " · on credit"}
            </p>
          )}
        </div>
        {kind === "BALANCE" || (kind === "BORROWED" && !entry.done) ? (
          // key: a new balance from the server (spending, buying) resets the box
          <BalanceInput
            key={entry.amount}
            entry={entry}
            disabled={isPending}
            onSave={(amount) =>
              run(() => setMoneyEntryAmountAction(entry.id, amount))
            }
          />
        ) : (
          <span
            className={cn(
              "text-sm font-semibold tabular-nums",
              entry.done && "text-muted-foreground",
            )}
          >
            {formatRupees(entry.amount)}
          </span>
        )}
        <Button
          variant="ghost"
          size="icon"
          disabled={isPending}
          onClick={() => run(() => deleteMoneyEntryAction(entry.id))}
          className="size-8 text-muted-foreground opacity-60 transition-colors group-hover:opacity-100 hover:bg-destructive/10 hover:text-destructive"
          aria-label={`Delete ${entry.title}`}
        >
          <Trash2 className="size-3.5" />
        </Button>
      </div>

      {paying === entry.id && (
        <div
          className="mt-2 flex flex-wrap items-center gap-2 pl-7"
          role="group"
          aria-label={
            kind === "EXPECTED"
              ? `Where ${entry.title} came in`
              : `How you paid for ${entry.title}`
          }
        >
          <span className="text-xs text-muted-foreground">
            {kind === "EXPECTED" ? "Came into" : "Paid with"}
          </span>
          {accounts.map((account) => (
            <Button
              key={account.id}
              size="sm"
              variant="outline"
              disabled={isPending}
              onClick={() =>
                run(
                  () => setMoneyEntryDoneAction(entry.id, true, account.id),
                  () => setPaying(null),
                )
              }
            >
              {account.title}
            </Button>
          ))}
          {kind === "TO_BUY" && (
            <Button
              size="sm"
              variant="outline"
              disabled={isPending}
              onClick={() =>
                run(
                  () => setMoneyEntryDoneAction(entry.id, true, "BORROWED"),
                  () => setPaying(null),
                )
              }
            >
              Borrowed / credit card
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            disabled={isPending}
            onClick={() =>
              run(
                () => setMoneyEntryDoneAction(entry.id, true, CASH),
                () => setPaying(null),
              )
            }
          >
            Cash / not tracked
          </Button>
          <Button
            size="sm"
            variant="ghost"
            disabled={isPending}
            onClick={() => setPaying(null)}
          >
            Cancel
          </Button>
        </div>
      )}
    </li>
  );

  return (
    <Card className="gap-0 rounded-2xl border border-border/70 bg-card py-0 shadow-xs ring-0">
      <CardHeader className="space-y-1 px-5 pt-5 pb-3 sm:px-6">
        <div className="flex items-baseline justify-between gap-3">
          <CardTitle className="text-base font-semibold">
            {section.title}
          </CardTitle>
          <span className="text-sm font-semibold tabular-nums">{summary}</span>
        </div>
        <CardDescription className="text-xs">
          {section.description}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3 px-3 pb-4 sm:px-4">
        <form onSubmit={add} className="flex flex-wrap gap-2 px-2">
          {(kind === "SPENT" || kind === "INCOME") && accounts.length > 0 && (
            <Select value={accountId ?? CASH} onValueChange={setPicked}>
              <SelectTrigger
                className="h-9 w-full"
                aria-label={kind === "INCOME" ? "Paid into" : "Paid from"}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {accounts.map((account) => (
                  <SelectItem key={account.id} value={account.id}>
                    {kind === "INCOME" ? "Into" : "Paid from"} {account.title}
                  </SelectItem>
                ))}
                <SelectItem value={CASH}>Cash or other (no account)</SelectItem>
              </SelectContent>
            </Select>
          )}
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={section.name}
            aria-label={section.name}
            maxLength={100}
            required
            className="h-9 min-w-0 flex-1"
          />
          <Input
            type="number"
            inputMode="decimal"
            min="0.01"
            step="any"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="₹"
            aria-label="Amount in rupees"
            required
            className="h-9 w-28"
          />
          <Button
            type="submit"
            size="icon"
            disabled={isPending}
            className="size-9 shrink-0"
            aria-label={`Add to ${section.title}`}
          >
            <Plus className="size-4" />
          </Button>
        </form>

        {open.length === 0 ? (
          <p className="px-3 py-3 text-center text-xs text-muted-foreground">
            {section.empty}
          </p>
        ) : (
          <ul className="space-y-1">{open.map(row)}</ul>
        )}

        {done.length > 0 && (
          <details className="px-3">
            <summary className="cursor-pointer text-xs font-medium text-muted-foreground">
              Done ({done.length})
            </summary>
            <ul className="mt-1 -mx-3 space-y-1">{done.map(row)}</ul>
          </details>
        )}
      </CardContent>
    </Card>
  );
}

// Saves on Enter or when you leave the box, only if the amount changed
function BalanceInput({
  entry,
  disabled,
  onSave,
}: {
  entry: MoneyEntry;
  disabled: boolean;
  onSave: (amount: number) => void;
}) {
  const [value, setValue] = useState(String(entry.amount));

  function save() {
    const amount = Number(value);
    if (value.trim() === "" || Number.isNaN(amount))
      return setValue(String(entry.amount));
    if (amount !== entry.amount) onSave(amount);
  }

  return (
    <Input
      type="number"
      inputMode="decimal"
      min="0"
      step="any"
      value={value}
      disabled={disabled}
      onChange={(e) => setValue(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
      aria-label={`Amount of ${entry.title} in rupees`}
      className="h-8 w-28 text-right font-semibold tabular-nums"
    />
  );
}
