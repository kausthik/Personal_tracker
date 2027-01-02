"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { createMoneyEntryAction, deleteMoneyEntryAction } from "@/src/actions/money.action";

type Props = {
  label: string;
  left: number; // still to pay this month
  paid: number;
  paidIds: string[];
  accounts: { id: string; title: string }[];
};

// Tick = paid this month: pick the account it left from and the rest is recorded and taken off that balance.
// Untick = undo every payment of this row this month.
export default function PlanPay({ label, left, paid, paidIds, accounts }: Props) {
  const [choosing, setChoosing] = useState(false);
  const [isPending, startTransition] = useTransition();
  const done = paid > 0 && left === 0;

  function run(action: () => Promise<unknown>) {
    startTransition(async () => {
      try {
        await action();
        setChoosing(false);
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Something went wrong");
      }
    });
  }

  const pay = (accountId?: string) =>
    run(() => createMoneyEntryAction({ kind: "PAID_OUT", title: label, amount: left, accountId }));

  return (
    <div className="flex flex-col items-end gap-1.5">
      <Checkbox
        checked={done || choosing}
        disabled={isPending || (left === 0 && paid === 0)}
        onCheckedChange={(checked) =>
          checked === true
            ? setChoosing(true)
            : run(async () => {
                for (const id of paidIds) await deleteMoneyEntryAction(id);
              })
        }
        aria-label={`Mark ${label} as ${done ? "not " : ""}paid this month`}
      />
      {choosing && (
        <div className="flex flex-wrap justify-end gap-1.5" role="group" aria-label={`Where ${label} was paid from`}>
          {accounts.map((account) => (
            <Button key={account.id} size="sm" variant="outline" disabled={isPending} onClick={() => pay(account.id)}>
              {account.title}
            </Button>
          ))}
          <Button size="sm" variant="outline" disabled={isPending} onClick={() => pay()}>
            Cash / not tracked
          </Button>
          <Button size="sm" variant="ghost" disabled={isPending} onClick={() => setChoosing(false)}>
            Cancel
          </Button>
        </div>
      )}
    </div>
  );
}
