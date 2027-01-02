import { z } from "zod";

import { MONEY_KINDS } from "@/src/lib/money";

export const moneyIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const moneyAmountSchema = z.coerce.number().min(0, "Amount can't be negative").max(10_000_000, "Amount is too large");

export const createMoneyEntrySchema = z.object({
  kind: z.enum(MONEY_KINDS),
  title: z.string().trim().min(1, "Name is required").max(100, "Name is too long"),
  amount: moneyAmountSchema,
  accountId: moneyIdSchema.optional(), // spending and income only: the account it came from or went into
});

// How a thing to buy was paid or money to receive arrived: an account id, on credit, or cash (no account)
export const paidFromSchema = z.union([moneyIdSchema, z.literal("BORROWED"), z.literal("CASH")]);

export type CreateMoneyEntryInput = z.infer<typeof createMoneyEntrySchema>;
