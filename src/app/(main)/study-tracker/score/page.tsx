import ScoreHistory from "@/src/components/study-tracker/score/score-history";
import ScoreView from "@/src/components/study-tracker/score/score-view";
import { TRIAL_START } from "@/src/config/score-data";
import { auth } from "@/src/lib/auth";
import { LEADERBOARD_USERS } from "@/src/lib/getleaderboard";
import { connectDB } from "@/src/lib/mongodb";
import { istDateKey } from "@/src/lib/weekly-rate";
import scoreService, { isOpen } from "@/src/services/score.service";
import { diaryDateSchema } from "@/src/zod/diary.schema";
import { redirect } from "next/navigation";

export default async function ScorePage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const today = istDateKey();
  const parsed = diaryDateSchema.safeParse((await searchParams).date);
  const date = parsed.success && parsed.data >= TRIAL_START && parsed.data <= today ? parsed.data : today;

  await connectDB();
  const { days, auto, standIn, leetcodeUsername } = await scoreService.getScore(session.user.id, date);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-background pb-16 text-foreground">
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {/* Keyed by date so each day starts with its own answers */}
        <ScoreView
          key={date}
          date={date}
          today={today}
          open={isOpen(date, today)}
          auto={auto}
          standIn={standIn}
          leetcodeUsername={leetcodeUsername}
          leetcodeUsers={LEADERBOARD_USERS}
          saved={days.find((d) => d.date === date)}
        />
        <ScoreHistory days={days} today={today} selected={date} />
      </div>
    </div>
  );
}
