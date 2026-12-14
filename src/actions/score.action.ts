"use server";

import { auth } from "../lib/auth";
import { revalidatePath } from "next/cache";

import { scoreRoute } from "@/lib/routes";
import { connectDB } from "../lib/mongodb";
import scoreService from "@/src/services/score.service";

import { saveScoreSchema, SaveScoreInput } from "@/src/zod/score.schema";

async function getUserId() {
  await connectDB();

  const session = await auth();

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  return session.user.id;
}

export async function saveScoreAction(data: SaveScoreInput) {
  const userId = await getUserId();

  await scoreService.saveDay(saveScoreSchema.parse(data), userId);

  revalidatePath(scoreRoute);
}
