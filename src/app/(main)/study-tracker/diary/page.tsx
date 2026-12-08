import { getDiaryAction } from "@/src/actions/diary.action";
import DiaryView from "@/src/components/study-tracker/diary/diary-view";
import { auth } from "@/src/lib/auth";
import { istDateKey } from "@/src/lib/weekly-rate";
import { diaryDateSchema } from "@/src/zod/diary.schema";
import { redirect } from "next/navigation";

export default async function DiaryPage({
  searchParams,
}: {
  searchParams: Promise<{ date?: string | string[] }>;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  const today = istDateKey();
  const parsed = diaryDateSchema.safeParse((await searchParams).date);
  const date = parsed.success ? parsed.data : today;

  const { content, entries } = await getDiaryAction(date);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-background pb-16 text-foreground">
      {/* Keyed by date so each day starts with its own text */}
      <DiaryView key={date} date={date} today={today} content={content} entries={entries} />
    </div>
  );
}
