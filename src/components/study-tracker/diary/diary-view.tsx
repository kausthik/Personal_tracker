"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { diaryRoute, homeRoute } from "@/lib/routes";
import { saveDiaryAction } from "@/src/actions/diary.action";
import { shiftDateKey } from "@/src/lib/weekly-rate";

interface DiaryViewProps {
  date: string; // YYYY-MM-DD
  today: string;
  content: string;
  entries: { date: string; preview: string }[];
}

const dayHref = (date: string) => `${diaryRoute}?date=${date}`;

const formatDay = (date: string) =>
  new Date(date).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

export default function DiaryView({ date, today, content, entries }: DiaryViewProps) {
  const [text, setText] = useState(content);
  const [isPending, startTransition] = useTransition();
  const dirty = text.trim() !== content;

  // Covers reload, tab close and the date form, which does a full page load
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function confirmLeave(e: { preventDefault: () => void }) {
    if (dirty && !window.confirm("Discard your unsaved changes?")) e.preventDefault();
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();

    startTransition(async () => {
      try {
        await saveDiaryAction({ date, content: text });
        toast.success(text.trim() ? "Diary saved" : "Entry removed");
      } catch {
        toast.error("Could not save your diary. Please try again.");
      }
    });
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="space-y-3">
        <Link
          href={homeRoute}
          onNavigate={confirmLeave}
          className="group inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" />
          Study tracker
        </Link>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Diary</h1>
      </header>

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <section className="space-y-4 rounded-2xl border border-border/70 bg-card p-5 shadow-xs sm:p-6 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1">
              <Button asChild variant="ghost" size="icon">
                <Link href={dayHref(shiftDateKey(date, -1))} onNavigate={confirmLeave} aria-label="Previous day">
                  <ChevronLeft className="size-4" />
                </Link>
              </Button>
              <h2 className="text-base font-semibold">{formatDay(date)}</h2>
              <Button asChild variant="ghost" size="icon">
                <Link href={dayHref(shiftDateKey(date, 1))} onNavigate={confirmLeave} aria-label="Next day">
                  <ChevronRight className="size-4" />
                </Link>
              </Button>
            </div>

            <div className="flex items-center gap-2">
              {date !== today && (
                <Button asChild variant="ghost">
                  <Link href={diaryRoute} onNavigate={confirmLeave}>Today</Link>
                </Button>
              )}
              <form action={diaryRoute} className="flex gap-2">
                <Input type="date" name="date" defaultValue={date} required aria-label="Go to date" />
                <Button type="submit" variant="outline">Go</Button>
              </form>
            </div>
          </div>

          <form onSubmit={handleSave} className="space-y-3">
            <Textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="What did you study? How did the day go?"
              maxLength={20000}
              aria-label={`Diary entry for ${formatDay(date)}`}
              className="min-h-80"
            />
            <div className="flex items-center justify-end gap-3">
              {dirty && <span className="text-xs text-muted-foreground">Unsaved changes</span>}
              <Button type="submit" disabled={isPending || !dirty}>
                {isPending ? "Saving..." : "Save"}
              </Button>
            </div>
          </form>
        </section>

        <section className="rounded-2xl border border-border/70 bg-card p-5 shadow-xs lg:col-span-4">
          <h2 className="mb-3 text-base font-semibold">Entries</h2>
          {entries.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              No entries yet. Write your first one.
            </p>
          ) : (
            <ul className="max-h-[32rem] space-y-1 overflow-y-auto">
              {entries.map((entry) => (
                <li key={entry.date}>
                  <Link
                    href={dayHref(entry.date)}
                    prefetch={false}
                    onNavigate={confirmLeave}
                    aria-current={entry.date === date ? "page" : undefined}
                    className="block rounded-xl px-3 py-2 transition-colors hover:bg-muted aria-[current=page]:bg-muted"
                  >
                    <p className="text-sm font-medium">{formatDay(entry.date)}</p>
                    <p className="line-clamp-2 text-xs break-words text-muted-foreground">{entry.preview}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
