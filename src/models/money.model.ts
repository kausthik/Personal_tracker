import { model, models, Schema } from "mongoose";

import { MONEY_KINDS } from "@/src/lib/money";

const moneyEntrySchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    kind: { type: String, enum: MONEY_KINDS, required: true },
    title: { type: String, required: true, trim: true },
    amount: { type: Number, required: true, min: 0 },
    done: { type: Boolean, default: false },
    accountId: { type: Schema.Types.ObjectId, ref: "MoneyEntry" },
    borrowId: { type: Schema.Types.ObjectId, ref: "MoneyEntry" },
    incomeId: { type: Schema.Types.ObjectId, ref: "MoneyEntry" },
  },
  { timestamps: true }
);

moneyEntrySchema.index({ userId: 1, createdAt: -1 });

// Hot reload keeps the old compiled model, which rejects new kinds and drops new fields; rebuild it in dev
if (process.env.NODE_ENV !== "production") delete models.MoneyEntry;

export const MoneyEntry = models.MoneyEntry || model("MoneyEntry", moneyEntrySchema);
