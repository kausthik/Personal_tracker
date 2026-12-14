import { z } from "zod";

import { Excuse, EXCUSES, MANUAL_ACTIONS } from "@/src/config/score-data";

export const saveScoreSchema = z.object({
  date: z.iso.date(),
  excuse: z.enum(Object.keys(EXCUSES) as Excuse[]),
  // Only known manual actions, each within its own limit
  counts: z.strictObject(
    Object.fromEntries(MANUAL_ACTIONS.map((a) => [a.id, z.number().int().min(0).max(a.max).optional()]))
  ),
});

export type SaveScoreInput = z.infer<typeof saveScoreSchema>;
