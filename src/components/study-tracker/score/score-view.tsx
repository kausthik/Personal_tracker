"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronLeft, ChevronRight, Minus, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { homeRoute, scoreRoute } from "@/lib/routes";
import { saveScoreAction, setLeetcodeUsernameAction } from "@/src/actions/score.action";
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
  REVISION_GOAL,
  REVISION_GOAL_BONUS,
  ScoreAction,
  ScoredDay,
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
  leetcodeUsername?: string;
  leetcodeUsers: string[];
  saved?: ScoredDay;
}

const GROUPS = [...(Object.keys(AREA_MAX) as Area[]), "Minus"] as const;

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
  if (date < LOCK_START) return "Trial week";
  const day = (Date.parse(date) - Date.parse(LOCK_START)) / 86_400_000 + 1;
  return day <= LOCK_DAYS ? `Day ${day} of ${LOCK_DAYS}` : `${LOCK_DAYS} days complete`;
}

export default function ScoreView({
  date,
  today,
  open,
  auto,
  standIn,
  leetcodeUsername,
  leetcodeUsers,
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

  function handleLeetcodeUser(username: string) {
    startTransition(async () => {
      try {
        await setLeetcodeUsernameAction(username);
        toast.success("LeetCode profile linked");
      } catch {
        toast.error("Could not link your LeetCode profile. Please try again.");
      }
    });
  }

  const excused = excuse !== "none";
  const shownScore = excused ? standIn : score;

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
          <ProgressRing value={shownScore ?? 0} size={128} stroke={11}>
            <span className="text-3xl font-bold tabular-nums">{shownScore ?? "–"}</span>
            <span className="text-[11px] font-medium text-muted-foreground">{excused ? "your average" : "out of 100"}</span>
          </ProgressRing>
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

        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span id="leetcode-label">Your LeetCode name</span>
          <Select value={leetcodeUsername ?? ""} onValueChange={handleLeetcodeUser} disabled={isPending}>
            <SelectTrigger aria-labelledby="leetcode-label">
              <SelectValue placeholder="Choose your name" />
            </SelectTrigger>
            <SelectContent>
              {leetcodeUsers.map((name) => (
                <SelectItem key={name} value={name}>{name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {!leetcodeUsername && (
            <span className="text-xs text-muted-foreground">Needed to count your LeetCode problems.</span>
          )}
        </div>

        <fieldset disabled={!open || isPending} className="grid gap-6 disabled:opacity-60 md:grid-cols-2">
          <legend className="sr-only">What you did on {formatDay(date)}</legend>
          {GROUPS.map((group) => (
            <div key={group}>
              <h3 className="mb-1 text-sm font-semibold">{group}</h3>
              <ul className="divide-y divide-border/60">
                {ACTIONS.filter((a) => a.group === group).map((action) => (
                  <ActionRow
                    key={action.id}
                    action={action}
                    count={counts[action.id]}
                    onChange={(count) => setManual((m) => ({ ...m, [action.id]: count }))}
                  />
                ))}
              </ul>
              {group === "Study" && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Revisions, topics and LeetCode are counted for you. {REVISION_GOAL} revisions add a +{REVISION_GOAL_BONUS} bonus.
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
  onChange,
}: {
  action: ScoreAction;
  count: number;
  onChange: (count: number) => void;
}) {
  const label = (
    <span className="flex-1">
      {action.name}{" "}
      <span className="text-xs tabular-nums text-muted-foreground">
        {action.points > 0 ? `+${action.points}` : action.points}
        {action.max > 1 && " each"}
      </span>
    </span>
  );

  if (action.auto) {
    return (
      <li className="flex items-center gap-3 py-3 text-sm">
        {label}
        <span className="font-semibold tabular-nums">{action.max === 1 ? (count ? "Yes" : "No") : count}</span>
      </li>
    );
  }

  if (action.max === 1) {
    return (
      <li>
        <label className="flex items-center gap-3 py-3 text-sm">
          {label}
          <Checkbox checked={count === 1} onCheckedChange={(v) => onChange(v === true ? 1 : 0)} />
        </label>
      </li>
    );
  }

  return (
    <li className="flex items-center gap-3 py-2 text-sm">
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
