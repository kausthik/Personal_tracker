import { scoreRoute } from "@/lib/routes";
import {
  averageScore,
  costliestMinus,
  EXCUSES,
  LOCK_DAYS,
  LOCK_START,
  ScoredDay,
  TRIAL_START,
} from "@/src/config/score-data";
import { shiftDateKey } from "@/src/lib/weekly-rate";

interface ScoreHistoryProps {
  days: ScoredDay[];
  today: string;
  selected: string;
}

const formatShort = (date: string) =>
  new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

function describe(day: ScoredDay | undefined, isToday: boolean) {
  if (!day) return { text: isToday ? "not saved yet" : "missed", color: "bg-muted text-muted-foreground" };
  const { excuse, score } = day;
  if (excuse !== "none") {
    return { text: `${EXCUSES[excuse]}, ${score === null ? "no average yet" : `average ${score} counts`}`, color: "bg-sky-500/30" };
  }
  if (score === null) return { text: "no score", color: "bg-muted text-muted-foreground" };
  const color = score >= 60 ? "bg-emerald-500 text-white" : score >= 30 ? "bg-emerald-500/50" : "bg-emerald-500/20";
  return { text: `${score} points`, color };
}

export default function ScoreHistory({ days, today, selected }: ScoreHistoryProps) {
  // The trial has its own grid, so it never mixes with the 100 days
  const locked = today >= LOCK_START;
  const start = locked ? LOCK_START : TRIAL_START;
  const length = locked ? LOCK_DAYS : (Date.parse(LOCK_START) - Date.parse(TRIAL_START)) / 86_400_000;

  const periodDays = days.filter((d) => d.date >= start);
  const weekStart = shiftDateKey(today, -6);
  const average = averageScore(periodDays.filter((d) => d.date >= weekStart));
  const worst = costliestMinus(periodDays);

  return (
    <section className="space-y-5 rounded-2xl border border-border/70 bg-card p-5 shadow-xs sm:p-6">
      <h2 className="text-base font-semibold">{locked ? `Your ${LOCK_DAYS} days` : "Trial week"}</h2>

      <dl className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-border/60 bg-muted/30 px-4 py-3">
          <dt className="text-xs text-muted-foreground">Average, last 7 days</dt>
          <dd className="text-lg font-bold tabular-nums">{average ?? "No days yet"}</dd>
        </div>
        <div className="rounded-xl border border-border/60 bg-muted/30 px-4 py-3">
          <dt className="text-xs text-muted-foreground">Costing you the most</dt>
          <dd className="text-lg font-bold">{worst ? `${worst.name} (${worst.points})` : "Nothing yet"}</dd>
        </div>
      </dl>

      <ol className="grid grid-cols-[repeat(auto-fill,minmax(2rem,1fr))] gap-1.5">
        {Array.from({ length }, (_, i) => {
          const date = shiftDateKey(start, i);
          const cell = "flex h-8 items-center justify-center rounded-md text-xs tabular-nums";

          if (date > today) {
            return (
              <li key={date} className={`${cell} border border-dashed border-border/60 text-muted-foreground/60`}>
                {i + 1}
              </li>
            );
          }

          const { text, color } = describe(periodDays.find((d) => d.date === date), date === today);
          const label = `Day ${i + 1}, ${formatShort(date)}: ${text}`;
          return (
            <li key={date}>
              {/* A plain link, so leaving with unsaved changes triggers the browser warning */}
              <a
                href={`${scoreRoute}?date=${date}`}
                title={label}
                aria-label={label}
                aria-current={date === selected ? "page" : undefined}
                className={`${cell} ${color} aria-[current=page]:ring-2 aria-[current=page]:ring-foreground/50`}
              >
                {i + 1}
              </a>
            </li>
          );
        })}
      </ol>
      <p className="text-xs text-muted-foreground">
        Darker green is a higher score, and the darkest is 60+. Grey is missed, blue is an excused day scored with your average.
      </p>
    </section>
  );
}
