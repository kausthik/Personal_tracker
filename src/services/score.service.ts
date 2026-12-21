import scoreRepository from "@/src/repositories/score.repository";

import { ACTIONS, Counts, Excuse, isLive, missedDays, SavedDay, scoreDays, standInScore, TRIAL_START } from "@/src/config/score-data";
import { getSnapshotsSince } from "@/src/lib/getleaderboard";
import { isBehindTop, istDateKey, shiftDateKey, solvedOn } from "@/src/lib/weekly-rate";
import { SaveScoreInput } from "@/src/zod/score.schema";

// shortcut: every account is scored on this LeetCode profile, store one per user if others use the score page
const LEETCODE_USERNAME = "kk_gangwar"; // must be in LEADERBOARD_USERS

// A day stays open until the end of the next day
export function isOpen(date: string, today = istDateKey()) {
  return date >= TRIAL_START && (date === today || date === shiftDateKey(today, -1));
}

class ScoreService {
  async getScore(userId: string, date = istDateKey()) {
    const [saved, revisions, topics, buildMarks, snapshots] = await Promise.all([
      scoreRepository.findDays(userId, TRIAL_START),
      scoreRepository.countRevisions(userId, TRIAL_START),
      scoreRepository.countTopics(userId, TRIAL_START),
      scoreRepository.sumBuildMarks(userId, TRIAL_START),
      // A week before the start, so the first days have a weekly average too
      getSnapshotsSince(shiftDateKey(TRIAL_START, -7)),
    ]);

    const mine = snapshots.filter((s) => s.username === LEETCODE_USERNAME);

    const autoCounts = (day: string): Counts => {
      const solved = solvedOn(mine, day);
      return {
        revisions: revisions[day] ?? 0,
        topics: topics[day] ?? 0,
        buildMarks: buildMarks[day] ?? 0,
        leetcodeEasy: solved.easy,
        leetcodeMedium: solved.medium,
        leetcodeHard: solved.hard,
        behindTop: isBehindTop(snapshots, LEETCODE_USERNAME, day) ? 1 : 0,
      };
    };

    const days = scoreDays(
      saved.map((d) => ({
        date: d.date as string,
        excuse: (d.excuse ?? "none") as Excuse,
        counts: { ...(d.counts as Counts | undefined), ...autoCounts(d.date) },
      }))
    );

    // Every day before `date`, saved or not, so a skipped day still counts as a miss
    const savedByDate = new Map(days.map((d) => [d.date, d]));
    const before: SavedDay[] = [];
    for (let day = TRIAL_START; day < date; day = shiftDateKey(day, 1)) {
      before.push(savedByDate.get(day) ?? { date: day, excuse: "none", counts: autoCounts(day) });
    }

    return { days, auto: autoCounts(date), standIn: standInScore(days, date), missed: missedDays(before) };
  }

  async saveDay(data: SaveScoreInput, userId: string) {
    if (!isOpen(data.date)) throw new Error("This day is closed.");
    if (ACTIONS.some((a) => !isLive(a, data.date) && (data.counts[a.id] ?? 0) > 0)) {
      throw new Error("Project hours are replaced by build & read steps.");
    }

    return scoreRepository.upsert(userId, data);
  }
}

export default new ScoreService();
