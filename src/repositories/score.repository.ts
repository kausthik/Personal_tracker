import { Model, Types } from "mongoose";

import { Build } from "@/src/models/build.model";
import { Revision } from "@/src/models/revision.model";
import { ScoreDay } from "@/src/models/score-day.model";
import { Study } from "@/src/models/study.model";
import { SaveScoreInput } from "@/src/zod/score.schema";

// How many documents fall on each IST day, from the given day onwards
async function countByDay(
  source: Model<unknown>,
  field: string,
  from: string,
  match: Record<string, unknown>
): Promise<Record<string, number>> {
  const rows = await source.aggregate<{ _id: string; count: number }>([
    { $match: { ...match, [field]: { $gte: new Date(`${from}T00:00:00+05:30`) } } },
    {
      $group: {
        _id: { $dateToString: { date: `$${field}`, format: "%Y-%m-%d", timezone: "Asia/Kolkata" } },
        count: { $sum: 1 },
      },
    },
  ]);

  return Object.fromEntries(rows.map((r) => [r._id, r.count]));
}

class ScoreRepository {
  async findDays(userId: string, from: string) {
    return ScoreDay.find({ userId, date: { $gte: from } }).sort({ date: 1 }).lean();
  }

  async countRevisions(userId: string, from: string) {
    return countByDay(Revision, "completedAt", from, { userId: new Types.ObjectId(userId), status: "COMPLETED" });
  }

  async countTopics(userId: string, from: string) {
    return countByDay(Study, "studiedAt", from, { userId: new Types.ObjectId(userId) });
  }

  // Marks of the build steps ticked on each IST day
  async sumBuildMarks(userId: string, from: string): Promise<Record<string, number>> {
    const rows = await Build.aggregate<{ _id: string; marks: number }>([
      { $match: { userId: new Types.ObjectId(userId) } },
      { $unwind: "$steps" },
      { $match: { "steps.completedAt": { $gte: new Date(`${from}T00:00:00+05:30`) } } },
      {
        $group: {
          _id: { $dateToString: { date: "$steps.completedAt", format: "%Y-%m-%d", timezone: "Asia/Kolkata" } },
          marks: { $sum: "$steps.marks" },
        },
      },
    ]);

    return Object.fromEntries(rows.map((r) => [r._id, r.marks]));
  }

  async upsert(userId: string, { date, counts, excuse }: SaveScoreInput) {
    return ScoreDay.updateOne({ userId, date }, { counts, excuse }, { upsert: true });
  }
}

export default new ScoreRepository();
