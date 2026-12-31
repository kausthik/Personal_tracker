"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { homeRoute, scoreRoute } from "@/lib/routes";
import { saveScoreAction } from "@/src/actions/score.action";
import ProgressRing from "@/src/components/study-tracker/progress-ring";
import {
  ACTIONS,
  Area,
  AREA_MAX,
  Counts,
  Excuse,
  EXCUSES,
  LOCK_DAYS,
  LOCK_START,
  MANUAL_ACTIONS,
  missMark,
  REVISION_GOAL,
  REVISION_GOAL_BONUS,
  ScoreAction,
  isLive,
  averageScore,
  BADGE_MEANINGS,
  BADGE_PERIODS,
  ScoredDay,
  scoreBadge,
  taglineFor,
  scoreDay,
  TRIAL_START,
} from "@/src/config/score-data";
import { shiftDateKey } from "@/src/lib/weekly-rate";

interface ScoreViewProps {
  date: string; // YYYY-MM-DD
  today: string;
  open: boolean; // closed days are read-only
  auto: Counts;
  standIn: number | null; // the average that counts if this day is excused
  missed: Counts; // days in a row each habit was skipped before `date`
  recentScores: (number | null)[]; // scores of the days before `date`, oldest first, for the badges
  saved?: ScoredDay;
}

const GROUPS = [...(Object.keys(AREA_MAX) as Area[]), "Minus"] as const;

// One colour per badge level, from grey up to violet
const BADGE_COLORS = [
  "bg-zinc-500/15 text-zinc-700 dark:text-zinc-300",
  "bg-red-500/15 text-red-700 dark:text-red-300",
  "bg-orange-500/15 text-orange-700 dark:text-orange-300",
  "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  "bg-yellow-500/20 text-yellow-800 dark:text-yellow-300",
  "bg-lime-500/20 text-lime-800 dark:text-lime-300",
  "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  "bg-teal-500/15 text-teal-700 dark:text-teal-300",
  "bg-sky-500/15 text-sky-700 dark:text-sky-300",
  "bg-violet-500/20 text-violet-700 dark:text-violet-300",
];

const dayHref = (date: string) => `${scoreRoute}?date=${date}`;

const formatDay = (date: string) =>
  new Date(date).toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });

function planLabel(date: string) {
  if (date < TRIAL_START) return "Not started";
  if (date < LOCK_START) return "Trial";
  const day = (Date.parse(date) - Date.parse(LOCK_START)) / 86_400_000 + 1;
  return day <= LOCK_DAYS ? `Day ${day} of ${LOCK_DAYS}` : `${LOCK_DAYS} days complete`;
}

export default function ScoreView({
  date,
  today,
  open,
  auto,
  standIn,
  missed,
  recentScores,
  saved,
}: ScoreViewProps) {
  const [manual, setManual] = useState<Counts>(() =>
    Object.fromEntries(MANUAL_ACTIONS.map((a) => [a.id, saved?.counts[a.id] ?? 0]))
  );
  const [excuse, setExcuse] = useState<Excuse>(saved?.excuse ?? "none");
  const [isPending, startTransition] = useTransition();

  const counts = { ...manual, ...auto };
  const { areas, minus, score } = scoreDay(counts);
  const dirty =
    excuse !== (saved?.excuse ?? "none") ||
    MANUAL_ACTIONS.some((a) => manual[a.id] !== (saved?.counts[a.id] ?? 0));

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  function confirmLeave(e: { preventDefault: () => void }) {
    if (dirty && !window.confirm("Discard your unsaved changes?")) e.preventDefault();
  }

  function handleSave() {
    startTransition(async () => {
      try {
        await saveScoreAction({ date, counts: manual, excuse });
        toast.success("Day saved");
      } catch {
        toast.error("Could not save this day. Please try again.");
      }
    });
  }

  const excused = excuse !== "none";
  const shownScore = excused ? standIn : score;
  const badges = [1, ...BADGE_PERIODS].map((period) => {
    // slice(-0) would keep every day, so the single day takes none of the earlier ones
    const before = period > 1 ? recentScores.slice(-(period - 1)) : [];
    const average = averageScore([...before, shownScore].map((score) => ({ score })));
    const label = period > 1 ? `Last ${period} days` : date === today ? "Today" : "This day";
    return { period, label, average, badge: average === null ? null : scoreBadge(average) };
  });

  const status = date < TRIAL_START
    ? `The trial starts on ${formatDay(TRIAL_START)}.`
    : !open
    ? saved ? "This day is closed." : "This day was missed and is now closed."
    : dirty ? "Unsaved changes" : saved ? "Saved" : "Not saved yet";

  return (
    <>
      <header className="space-y-3">
        <Link
          href={homeRoute}
          onNavigate={confirmLeave}
          className="group inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" />
          Study tracker
        </Link>
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Daily score</h1>
        <p className="text-sm font-medium text-muted-foreground">{taglineFor(date)}</p>
      </header>

      <section className="space-y-6 rounded-2xl border border-border/70 bg-card p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1">
            {date > TRIAL_START && (
              <Button asChild variant="ghost" size="icon">
                <Link href={dayHref(shiftDateKey(date, -1))} onNavigate={confirmLeave} aria-label="Previous day">
                  <ChevronLeft className="size-4" />
                </Link>
              </Button>
            )}
            <h2 className="text-base font-semibold">{formatDay(date)}</h2>
            {date < today && (
              <Button asChild variant="ghost" size="icon">
                <Link href={dayHref(shiftDateKey(date, 1))} onNavigate={confirmLeave} aria-label="Next day">
                  <ChevronRight className="size-4" />
                </Link>
              </Button>
            )}
          </div>
          <span className="text-sm font-medium text-muted-foreground">{planLabel(date)}</span>
        </div>

        <div className="flex flex-col items-center gap-6 sm:flex-row">
          <div className="flex flex-col items-center gap-2">
            <ProgressRing value={shownScore ?? 0} size={128} stroke={11}>
              <span className="text-3xl font-bold tabular-nums">{shownScore ?? "–"}</span>
              <span className="text-[11px] font-medium text-muted-foreground">{excused ? "your average" : "out of 100"}</span>
            </ProgressRing>
            <dl className="flex gap-4">
              {badges.map(({ period, label, average, badge }) => (
                <div key={period} className="flex flex-col items-center gap-1">
                  <dt className="text-[11px] text-muted-foreground">{label}</dt>
                  <dd className="flex flex-col items-center gap-1">
                    {badge ? (
                      <>
                        <Badge className={BADGE_COLORS[badge.level]}>{badge.name}</Badge>
                        <span className="max-w-28 text-center text-[11px] leading-tight text-muted-foreground">{BADGE_MEANINGS[badge.level]}</span>
                        <span className="text-[11px] tabular-nums text-muted-foreground">{period > 1 ? `average ${average}` : `${average} points`}</span>
                      </>
                    ) : (
                      <span className="text-[11px] text-muted-foreground">No score yet</span>
                    )}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="w-full flex-1 space-y-3">
            {(Object.keys(AREA_MAX) as Area[]).map((area) => (
              <div key={area} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium">{area}</span>
                  <span className="tabular-nums text-muted-foreground">{areas[area]}/{AREA_MAX[area]}</span>
                </div>
                <Progress
                  value={(areas[area] / AREA_MAX[area]) * 100}
                  aria-label={`${area} points`}
                  indicatorClassName="bg-emerald-500"
                />
              </div>
            ))}
            <p className="flex justify-between text-xs">
              <span className="font-medium">Minus points</span>
              <span className="tabular-nums text-red-600 dark:text-red-400">{minus}</span>
            </p>
          </div>
        </div>

        <fieldset disabled={!open || isPending} className="grid gap-6 disabled:opacity-60 md:grid-cols-2">
          <legend className="sr-only">What you did on {formatDay(date)}</legend>
          {GROUPS.map((group) => (
            <div key={group}>
              <h3 className="mb-1 text-sm font-semibold">{group}</h3>
              {group === "Minus" && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                  Mark this strictly. Do not lie to yourself.
                </p>
              )}
              <ul className="divide-y divide-border/60">
                {ACTIONS.filter((a) => a.group === group && isLive(a, date)).map((action) => (
                  <ActionRow
                    key={action.id}
                    action={action}
                    count={counts[action.id]}
                    mark={missMark(action.id, missed[action.id] ?? 0, (counts[action.id] ?? 0) > 0)}
                    missed={missed[action.id] ?? 0}
                    onChange={(count) => setManual((m) => ({ ...m, [action.id]: count }))}
                  />
                ))}
              </ul>
              {group === "Study" && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Revisions, topics, LeetCode and build & read steps are counted for you. {REVISION_GOAL} revisions add a +{REVISION_GOAL_BONUS} bonus.
                </p>
              )}
            </div>
          ))}
        </fieldset>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border/60 pt-4">
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span id="excuse-label">Type of day</span>
            <Select value={excuse} onValueChange={(v) => setExcuse(v as Excuse)} disabled={!open || isPending}>
              <SelectTrigger aria-labelledby="excuse-label">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.entries(EXCUSES).map(([value, name]) => (
                  <SelectItem key={value} value={value}>{name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            {excused && <span className="text-xs text-muted-foreground">Your recent average counts for this day.</span>}
          </div>
          <div className="flex items-center gap-3">
            <span role="status" className="text-xs text-muted-foreground">{status}</span>
            {open && (
              <Button onClick={handleSave} disabled={isPending || (!!saved && !dirty)}>
                {isPending ? "Saving..." : "Save"}
              </Button>
            )}
          </div>
        </div>
      </section>
    </>
  );
}

function ActionRow({
  action,
  count,
  mark,
  missed,
  onChange,
}: {
  action: ScoreAction;
  count: number;
  mark: "red" | "blue" | null;
  missed: number;
  onChange: (count: number) => void;
}) {
  const label = (
    <span className="flex-1">
      {action.name}{" "}
      <span className="text-xs tabular-nums text-muted-foreground">
        {action.points > 0 ? `+${action.points}` : action.points}
        {action.max > 1 && " each"}
      </span>
      {mark && (
        <span className={`block text-xs font-medium ${mark === "red" ? "text-red-600 dark:text-red-400" : "text-blue-600 dark:text-blue-400"}`}>
          Not done for {missed} day{missed === 1 ? "" : "s"}{mark === "blue" && " — do it today"}
        </span>
      )}
    </span>
  );
  const markClass = mark === "red" ? " -mx-2 rounded-md bg-red-500/10 px-2" : mark === "blue" ? " -mx-2 rounded-md bg-blue-500/10 px-2" : "";

  if (action.auto) {
    return (
      <li className={`flex items-center gap-3 py-3 text-sm${markClass}`}>
        {label}
        <span className="font-semibold tabular-nums">{action.max === 1 ? (count ? "Yes" : "No") : count}</span>
      </li>
    );
  }

  if (action.max === 1) {
    return (
      <li className={markClass}>
        <label className="flex items-center gap-3 py-3 text-sm">
          {label}
          <Checkbox checked={count === 1} onCheckedChange={(v) => onChange(v === true ? 1 : 0)} />
        </label>
      </li>
    );
  }

  return (
    <li className={`flex items-center gap-3 py-2 text-sm${markClass}`}>
      {label}
      <span className="flex items-center gap-1">
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={`Less: ${action.name}`}
          disabled={count <= 0}
          onClick={() => onChange(count - 1)}
        >
          <Minus className="size-4" />
        </Button>
        <span aria-live="polite" className="w-7 text-center font-semibold tabular-nums">{count}</span>
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={`More: ${action.name}`}
          disabled={count >= action.max}
          onClick={() => onChange(count + 1)}
        >
          <Plus className="size-4" />
        </Button>
      </span>
    </li>
  );
}
