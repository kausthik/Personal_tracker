import { NextResponse } from "next/server";
import { connectDB } from "@/src/lib/mongodb";
import { getRecentAccepted, getUserData } from "@/src/lib/graphql";
import { LEADERBOARD_USERS } from "@/src/lib/getleaderboard";
import { lateSolves, snapshotDateKey, type Snapshot } from "@/src/lib/weekly-rate";
import LeetCodeSnapshot from "@/src/models/leetcode-snapshot.model";

export const dynamic = "force-dynamic";

// Called by Vercel Cron at 23:50 IST (see vercel.json); Vercel sends `Bearer $CRON_SECRET`
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  await connectDB();
  const date = snapshotDateKey();
  const results = await Promise.allSettled(LEADERBOARD_USERS.map((u) => getUserData(u)));

  // getUserData returns all zeros on failure; saving that would wreck the weekly rate, so skip it
  const users = results.flatMap((r) => (r.status === "fulfilled" && r.value.total > 0 ? [r.value] : []));

  await LeetCodeSnapshot.bulkWrite(
    users.map(({ username, easy, medium, hard, total }) => ({
      updateOne: {
        filter: { username, date },
        update: { $set: { easy, medium, hard, total } },
        upsert: true,
      },
    }))
  );

  // Move solves LeetCode counted late back to the last snapshot when they were accepted before it was
  // saved: +1 on that row raises its day's difference by 1 and lowers today's by 1
  const moved = [];
  for (const user of users) {
    const [prev, before] = await LeetCodeSnapshot.find({ username: user.username, date: { $lt: date } })
      .sort({ date: -1 })
      .limit(2)
      .lean<(Snapshot & { createdAt: Date })[]>();
    if (!prev) continue;
    // LeetCode failing here only means late solves stay on today, as before
    const subs = await getRecentAccepted(user.username).catch(() => []);
    const since = before ? before.createdAt.getTime() : 0;
    for (const difficulty of lateSolves({ ...prev, savedAt: prev.createdAt.getTime() }, user, subs, since)) {
      await LeetCodeSnapshot.updateOne(
        { username: user.username, date: prev.date },
        { $inc: { [difficulty]: 1, total: 1 } }
      );
      moved.push({ username: user.username, day: prev.date, difficulty });
    }
  }

  return NextResponse.json({
    date,
    moved,
    saved: users.map((u) => u.username),
    skipped: LEADERBOARD_USERS.filter((u) => !users.some((s) => s.username === u)),
  });
}
