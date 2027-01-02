"use server";

import { revalidatePath } from "next/cache";
import { auth } from "../lib/auth";
import { connectDB } from "../lib/mongodb";
import moneyService from "@/src/services/money.service";
import {
  createMoneyEntrySchema,
  CreateMoneyEntryInput,
  moneyAmountSchema,
  moneyIdSchema as idSchema,
  paidFromSchema,
} from "@/src/zod/money.schema";

async function getUserId() {
  await connectDB();

  const session = await auth();

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  return session.user.id;
}

export async function createMoneyEntryAction(data: CreateMoneyEntryInput) {
  const userId = await getUserId();

  await moneyService.createEntry(createMoneyEntrySchema.parse(data), userId);

  revalidatePath("/money-tracker");
}

export async function getMoneyEntriesAction() {
  return moneyService.getEntries(await getUserId());
}

// paidFrom: for a thing to buy or money to receive being ticked: an account id, "BORROWED" or "CASH"
export async function setMoneyEntryDoneAction(id: string, done: boolean, paidFrom?: string) {
  const userId = await getUserId();

  await moneyService.setDone(
    idSchema.parse(id),
    done === true,
    userId,
    paidFrom === undefined ? undefined : paidFromSchema.parse(paidFrom)
  );

  revalidatePath("/money-tracker");
}

export async function setMoneyEntryAmountAction(id: string, amount: number) {
  const userId = await getUserId();

  await moneyService.setAmount(idSchema.parse(id), moneyAmountSchema.parse(amount), userId);

  revalidatePath("/money-tracker");
}

export async function deleteMoneyEntryAction(id: string) {
  const userId = await getUserId();

  await moneyService.deleteEntry(idSchema.parse(id), userId);

  revalidatePath("/money-tracker");
}
