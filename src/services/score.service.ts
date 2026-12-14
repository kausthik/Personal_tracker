import scoreRepository from "@/src/repositories/score.repository";

import { Counts, Excuse, scoreDays, standInScore, TRIAL_START } from "@/src/config/score-data";
import { getSnapshotsSince } from "@/src/lib/getleaderboard";
import { isBehindTop, istDateKey, shiftDateKey, solvedOn } from "@/src/lib/weekly-rate";
import { SaveScoreInput } from "@/src/zod/score.schema";

// A day stays open until the end of the next day
export function isOpen(date: string, today = istDateKey()) {
  return date >= TRIAL_START && (date === today || date === shiftDateKey(today, -1));
}

class ScoreService {
  async getScore(userId: string, date = istDateKey()) {
    const [saved, revisions, topics, leetcodeUsername] = await Promise.all([
      scoreRepository.findDays(userId, TRIAL_START),
      scoreRepository.countRevisions(userId, TRIAL_START),
      scoreRepository.countTopics(userId, TRIAL_START),
      scoreRepository.findLeetcodeUsername(userId),
    ]);

    // A week before the start, so the first days have a weekly average too
    const snapshots = leetcodeUsername ? await getSnapshotsSince(shiftDateKey(TRIAL_START, -7)) : [];
    const mine = snapshots.filter((s) => s.username === leetcodeUsername);

    const autoCounts = (day: string): Counts => {
      const solved = solvedOn(mine, day);
      return {
        revisions: revisions[day] ?? 0,
        topics: topics[day] ?? 0,
        leetcodeEasy: solved.easy,
        leetcodeMedium: solved.medium,
        leetcodeHard: solved.hard,
        behindTop: leetcodeUsername && isBehindTop(snapshots, leetcodeUsername, day) ? 1 : 0,
      };
    };

    const days = scoreDays(
      saved.map((d) => ({
        date: d.date as string,
        excuse: (d.excuse ?? "none") as Excuse,
        counts: { ...(d.counts as Counts | undefined), ...autoCounts(d.date) },
      }))
    );

    return { days, auto: autoCounts(date), standIn: standInScore(days, date), leetcodeUsername };
  }

  setLeetcodeUsername(userId: string, username: string) {
    return scoreRepository.setLeetcodeUsername(userId, username);
  }

  async saveDay(data: SaveScoreInput, userId: string) {
    if (!isOpen(data.date)) throw new Error("This day is closed.");

    return scoreRepository.upsert(userId, data);
  }
}

export default new ScoreService();
