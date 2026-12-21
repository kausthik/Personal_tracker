import { z } from "zod";

export const BUILD_TYPES = ["BUILD", "READ"] as const;

export const buildStepSchema = z.object({
  title: z.string().trim().min(1, "Step title is required").max(150, "Step title is too long"),
  marks: z.number().int().min(1, "Marks must be at least 1").max(20, "A step is worth at most 20 marks"),
});

export const createBuildSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(150, "Title is too long"),
  type: z.enum(BUILD_TYPES),
  steps: z.array(buildStepSchema).min(1, "Add at least one step").max(30, "Too many steps"),
});

export type BuildStepInput = z.infer<typeof buildStepSchema>;
export type CreateBuildInput = z.infer<typeof createBuildSchema>;
