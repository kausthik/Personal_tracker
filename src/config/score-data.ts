// Points for the 100-day plan (no imports, so node --test can run it).
// Locked from LOCK_START for LOCK_DAYS days: scores are recalculated from this file, so an edit changes past days too.

export const TRIAL_START = "2026-12-14";
export const LOCK_START = "2026-12-19";
export const LOCK_DAYS = 100;

export const AREA_MAX = { Study: 45, Body: 30, Confidence: 25 };
export type Area = keyof typeof AREA_MAX;

// Fixed here rather than read from REVISION_COUNT, so the goal stays locked too
export const REVISION_GOAL = 4;
export const REVISION_GOAL_BONUS = 5;

export interface ScoreAction {
  id: string; // saved in the database, never rename
  group: Area | "Minus";
  name: string;
  points: number; // per count
  max: number; // highest count that scores; 1 = yes/no
  auto?: boolean; // counted by the app, never typed in
  until?: string; // last day it can be entered; older days keep their points
}

export const ACTIONS: ScoreAction[] = [
  { id: "revisions", group: "Study", name: "Revisions", points: 5, max: 9, auto: true },
  { id: "topics", group: "Study", name: "New topics learned", points: 5, max: 9, auto: true },
  { id: "leetcodeEasy", group: "Study", name: "LeetCode easy", points: 1, max: 45, auto: true },
  { id: "leetcodeMedium", group: "Study", name: "LeetCode medium", points: 2.5, max: 18, auto: true },
  { id: "leetcodeHard", group: "Study", name: "LeetCode hard", points: 7, max: 7, auto: true },
  { id: "buildMarks", group: "Study", name: "Build & read steps done (marks)", points: 1, max: 20, auto: true },
  // Replaced by buildMarks
  { id: "projectHours", group: "Study", name: "Project work (hours)", points: 5, max: 9, until: "2026-12-21" },

  { id: "runKm", group: "Body", name: "Running (km)", points: 4, max: 5 },
  { id: "workout", group: "Body", name: "Gym or home workout", points: 10, max: 1 },
  { id: "sleep", group: "Body", name: "Slept 7 to 9 hours last night (not less, not more)", points: 5, max: 1 },

  { id: "pages", group: "Confidence", name: "English or Hindi writing (pages)", points: 5, max: 2 },
  { id: "newPerson", group: "Confidence", name: "Talked to a new person", points: 5, max: 1 },
  { id: "publicSpeaking", group: "Confidence", name: "Spoke in public, class or a meeting", points: 10, max: 1 },
  { id: "recording", group: "Confidence", name: "Recorded myself speaking for 5 min", points: 5, max: 1 },
  { id: "fear", group: "Confidence", name: "Did one thing I was afraid of", points: 5, max: 1 },
  { id: "jobApplications", group: "Confidence", name: "Job applications", points: 1.5, max: 4 },
  { id: "resume", group: "Confidence", name: "Worked on my resume (even one line)", points: 5, max: 1 },

  { id: "behindTop", group: "Minus", name: "Behind the top LeetCode weekly average", points: -5, max: 1, auto: true },
  { id: "scrolling", group: "Minus", name: "Instagram, reels or Shorts (30 min blocks)", points: -5, max: 20 },
  { id: "morningPhone", group: "Minus", name: "Phone in the first 30 min after waking", points: -5, max: 1 },
  { id: "noStudy", group: "Minus", name: "No study at all", points: -10, max: 1 },
  { id: "outsideFood", group: "Minus", name: "Outside food", points: -5, max: 1 },
  { id: "lateSleep", group: "Minus", name: "Slept after 1 AM last night", points: -5, max: 1 },
  { id: "porn", group: "Minus", name: "Porn or masturbation", points: -5, max: 1 },
  { id: "impulseSpending", group: "Minus", name: "Impulse spending", points: -5, max: 1 },
  { id: "brokenPromise", group: "Minus", name: "Broke a promise or arrived late", points: -5, max: 1 },
  { id: "avoided", group: "Minus", name: "Avoided something important", points: -5, max: 1 },
];

export const MANUAL_ACTIONS = ACTIONS.filter((a) => !a.auto);

// Whether an action can still be entered on `date`
export const isLive = (action: ScoreAction, date: string) => !action.until || date <= action.until;

export type Counts = Record<string, number>; // action id -> count

const pointsFor = (action: ScoreAction, counts: Counts) =>
  Math.min(counts[action.id] ?? 0, action.max) * action.points;

export function scoreDay(counts: Counts) {
  const sum = (group: ScoreAction["group"]) =>
    ACTIONS.filter((a) => a.group === group).reduce((total, a) => total + pointsFor(a, counts), 0);

  const bonus = (counts.revisions ?? 0) >= REVISION_GOAL ? REVISION_GOAL_BONUS : 0;
  const areas: Record<Area, number> = {
    Study: Math.min(sum("Study") + bonus, AREA_MAX.Study),
    Body: Math.min(sum("Body"), AREA_MAX.Body),
    Confidence: Math.min(sum("Confidence"), AREA_MAX.Confidence),
  };
  const minus = sum("Minus");

  return { areas, minus, score: Math.max(0, areas.Study + areas.Body + areas.Confidence + minus) };
}

// Days that can't be judged normally: your recent average counts instead of that day's points
export const EXCUSES = {
  none: "Normal day",
  sick: "Ill or injured",
  travel: "Travelling",
  other: "Other valid reason",
};
export type Excuse = keyof typeof EXCUSES;

export interface SavedDay {
  date: string; // YYYY-MM-DD
  excuse: Excuse;
  counts: Counts;
}

export interface ScoredDay extends SavedDay {
  score: number | null; // null = excused before there was any average to use
}

export function averageScore(days: { score: number | null }[]) {
  const scores = days.flatMap((d) => (d.score === null ? [] : [d.score]));
  return scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
}

// Averages never mix the trial with the 100 days
const periodStart = (date: string) => (date >= LOCK_START ? LOCK_START : TRIAL_START);

// What an excused day scores: the average of the last 7 normal days before it
export function standInScore(days: ScoredDay[], date: string) {
  return averageScore(days.filter((d) => d.excuse === "none" && d.date >= periodStart(date) && d.date < date).slice(-7));
}

// Expects days oldest first
export function scoreDays(days: SavedDay[]) {
  const scored: ScoredDay[] = [];
  for (const day of days) {
    const score = day.excuse === "none" ? scoreDay(day.counts).score : standInScore(scored, day.date);
    scored.push({ ...day, score });
  }
  return scored;
}

// The minus action that took the most points, or null if there were none
export function costliestMinus(days: SavedDay[]) {
  const normal = days.filter((d) => d.excuse === "none");
  return ACTIONS.filter((a) => a.group === "Minus")
    .map((a) => ({ name: a.name, points: normal.reduce((total, d) => total + pointsFor(a, d.counts), 0) }))
    .reduce<{ name: string; points: number } | null>(
      (worst, a) => (a.points < (worst?.points ?? 0) ? a : worst),
      null
    );
}

// A habit turns red after this many days in a row without it, and shows a blue warning one day earlier
export const MISS_LIMIT = 2;
export const MISS_LIMITS: Counts = { publicSpeaking: 10 };

// For each habit, how many days in a row it was skipped at the end of `days` (oldest first).
// Excused days are passed over: they neither count as a miss nor break the run.
export function missedDays(days: SavedDay[]) {
  const missed: Counts = {};
  for (const action of ACTIONS.filter((a) => a.group !== "Minus" && !a.until)) {
    let count = 0;
    for (let i = days.length - 1; i >= 0; i--) {
      if (days[i].excuse !== "none") continue;
      if ((days[i].counts[action.id] ?? 0) > 0) break;
      count++;
    }
    missed[action.id] = count;
  }
  return missed;
}

// "red" once the limit is reached, "blue" the day before; nothing if the habit is done today
export function missMark(id: string, missed: number, doneToday: boolean) {
  const limit = MISS_LIMITS[id] ?? MISS_LIMIT;
  if (doneToday) return null;
  return missed >= limit ? "red" : missed === limit - 1 ? "blue" : null;
}

// One badge for every 10 points: 0–9 is the first, 90–100 the last
export const SCORE_BADGES = [
  "Fallen",
  "Awakened",
  "Recruit",
  "Soldier",
  "Fighter",
  "Warrior",
  "Slayer",
  "Champion",
  "Conqueror",
  "Legend",
];

// One line a day, the same all day, cycling through the list
export const TAGLINES = [
  "मुझे पापा की नौकरी छुड़वानी है, अब उन्हें आराम देना है।",
  "मम्मी ने मेरे लिए सब कुछ किया, अब मुझे उनके लिए कुछ करना है।",
  "मुझे अपनी फील्ड का मास्टर बनना है।",
  "मुझे अर्जुन भैया से आगे निकलना है।",
  "मैं औसत बनने के लिए पैदा नहीं हुआ।",
  "रील्स नहीं, रिज़ल्ट चाहिए।",
  "आज की मेहनत, कल की पहचान है।",
];

export function taglineFor(date: string) {
  return TAGLINES[Math.floor(Date.parse(date) / 86_400_000) % TAGLINES.length];
}

// What each badge means, same order as SCORE_BADGES
export const BADGE_MEANINGS = [
  "Knocked down, not fighting today",
  "Woke up, realised the fight",
  "Joined the army, training starts",
  "Shows up and follows the drill",
  "Fights back hard",
  "Fights with discipline every day",
  "Kills tasks and goals",
  "Wins again and again",
  "Takes over every area of life",
  "Remembered forever",
];

export function scoreBadge(score: number) {
  const level = Math.min(Math.floor(score / 10), SCORE_BADGES.length - 1);
  const from = level * 10;
  return { level, name: SCORE_BADGES[level], range: `${from}–${level === 9 ? 100 : from + 9}` };
}

// Periods a badge is averaged over, the selected day included
export const BADGE_PERIODS = [10, 30];

// Scores of the `count` days before `date`, within its own period: a day never saved counts 0,
// an excused day its stand-in, and one excused before any average existed is null (averageScore skips it)
export function scoresBefore(days: ScoredDay[], date: string, count: number) {
  const byDate = new Map(days.map((d) => [d.date, d.score]));
  const scores: (number | null)[] = [];
  for (let i = count; i >= 1; i--) {
    const day = new Date(Date.parse(date) - i * 86_400_000).toISOString().slice(0, 10);
    if (day < periodStart(date)) continue;
    scores.push(byDate.get(day) ?? (byDate.has(day) ? null : 0));
  }
  return scores;
}
