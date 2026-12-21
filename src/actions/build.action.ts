"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { auth } from "../lib/auth";
import { connectDB } from "../lib/mongodb";
import buildService from "@/src/services/build.service";
import { buildStepSchema, BuildStepInput, createBuildSchema, CreateBuildInput } from "@/src/zod/build.schema";

const idSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

async function getUserId() {
  await connectDB();

  const session = await auth();

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  return session.user.id;
}

// The daily score counts ticked steps, so it changes too
function refresh() {
  revalidatePath("/study-tracker");
  revalidatePath("/study-tracker/score");
}

export async function createBuildAction(data: CreateBuildInput) {
  const userId = await getUserId();

  await buildService.createBuild(createBuildSchema.parse(data), userId);

  refresh();
}

export async function getBuildsAction() {
  return buildService.getBuilds(await getUserId());
}

export async function setBuildStepDoneAction(id: string, stepId: string, done: boolean) {
  const userId = await getUserId();

  await buildService.setStepDone(idSchema.parse(id), idSchema.parse(stepId), done === true, userId);

  refresh();
}

export async function addBuildStepAction(id: string, step: BuildStepInput) {
  const userId = await getUserId();

  await buildService.addStep(idSchema.parse(id), buildStepSchema.parse(step), userId);

  refresh();
}

export async function deleteBuildAction(id: string) {
  const userId = await getUserId();

  await buildService.deleteBuild(idSchema.parse(id), userId);

  refresh();
}
