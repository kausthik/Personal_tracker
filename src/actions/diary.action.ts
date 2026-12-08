"use server";

import { auth } from "../lib/auth";
import { revalidatePath } from "next/cache";

import { diaryRoute } from "@/lib/routes";
import { connectDB } from "../lib/mongodb";
import diaryService from "@/src/services/diary.service";

import { diaryDateSchema, saveDiarySchema, SaveDiaryInput } from "@/src/zod/diary.schema";

async function getUserId() {
  await connectDB();

  const session = await auth();

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  return session.user.id;
}

export async function getDiaryAction(date: string) {
  const userId = await getUserId();

  return diaryService.getDiary(userId, diaryDateSchema.parse(date));
}

export async function saveDiaryAction(data: SaveDiaryInput) {
  const userId = await getUserId();

  await diaryService.saveEntry(saveDiarySchema.parse(data), userId);

  revalidatePath(diaryRoute);
}
