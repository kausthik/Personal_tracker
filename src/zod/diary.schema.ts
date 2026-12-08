import { z } from "zod";

export const diaryDateSchema = z.iso.date();

export const saveDiarySchema = z.object({
  date: diaryDateSchema,
  // Empty content removes the day's entry
  content: z.string().trim().max(20000, "Entry is too long"),
});

export type SaveDiaryInput = z.infer<typeof saveDiarySchema>;
