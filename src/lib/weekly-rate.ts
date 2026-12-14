// Pure helpers for the nightly LeetCode snapshot / weekly rate (no imports, so node --test can run it)

export interface Snapshot {
  username: string;
  date: string; // "YYYY-MM-DD" (IST)
  easy: number;
  medium: number;
  hard: number;
  total: number;
}

const DAY_MS = 86_400_000;

export function istDateKey(now = new Date()) {
  return now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

// IST calendar date of the run. Shifted back 1h because Vercel Hobby fires the 23:50 cron
// anywhere in that hour, which can cross midnight into the next day.
export function snapshotDateKey(now = new Date()) {
  return istDateKey(new Date(now.getTime() - 3_600_000));
}

// Live counts stand in for today's snapshot, so today's solves count before the nightly cron runs
export function withLive(snapshots: Snapshot[], live: Omit<Snapshot, "date">[], today: string) {
  return [
    ...snapshots.filter((s) => s.date < today),
    // getUserData returns zeros on failure; a zero row would read as a huge drop
    ...live.filter((u) => u.total > 0).map(({ username, easy, medium, hard, total }) => ({ username, date: today, easy, medium, hard, total })),
  ];
}

// Daily = new problems since yesterday's snapshot; users without one keep their calendar count
export function dailySolved<T extends { username: string; total: number; daily: number }>(live: T[], yesterday: Snapshot[]) {
  return live.map((u) => {
    const base = yesterday.find((s) => s.username === u.username);
    return base && u.total > 0 ? { ...u, daily: Math.max(0, u.total - base.total) } : u;
  });
}

export function shiftDateKey(key: string, days: number) {
  return new Date(Date.parse(key) + days * DAY_MS).toISOString().slice(0, 10);
}

const perDay = (delta: number, days: number) => (days > 0 ? Math.round((Math.max(0, delta) / days) * 100) / 100 : 0);

// Per-day solve rate between each user's oldest and newest snapshot (caller passes the window, e.g. last 7 or 30 days)
export function computeRates(usernames: string[], snapshots: Snapshot[]) {
  return usernames.map((username) => {
    const mine = snapshots.filter((s) => s.username === username).sort((a, b) => a.date.localeCompare(b.date));
    const first = mine[0];
    const last = mine[mine.length - 1];
    const days = first ? (Date.parse(last.date) - Date.parse(first.date)) / DAY_MS : 0;

    return {
      username,
      easy: first ? perDay(last.easy - first.easy, days) : 0,
      medium: first ? perDay(last.medium - first.medium, days) : 0,
      hard: first ? perDay(last.hard - first.hard, days) : 0,
      total: first ? perDay(last.total - first.total, days) : 0,
      daily: 0,
      rating: 0,
    };
  });
}

// Problems one user solved on `date`: that day's snapshot minus the latest one before it
export function solvedOn(mine: Snapshot[], date: string) {
  const end = mine.find((s) => s.date === date);
  const base = mine.filter((s) => s.date < date).sort((a, b) => b.date.localeCompare(a.date))[0];
  const diff = (key: "easy" | "medium" | "hard") => (end && base ? Math.max(0, end[key] - base[key]) : 0);
  return { easy: diff("easy"), medium: diff("medium"), hard: diff("hard") };
}

// Whether the user's 7-day rate on `date` was below the best one, as on the weekly board
export function isBehindTop(snapshots: Snapshot[], username: string, date: string) {
  const week = snapshots.filter((s) => s.date >= shiftDateKey(date, -7) && s.date <= date);
  const rates = computeRates([...new Set(week.map((s) => s.username))], week);
  const mine = rates.find((r) => r.username === username);
  return mine !== undefined && rates.some((r) => r.total > mine.total);
}

// Days until a chaser passes the leader if both keep their current per-day rates; null = never at this pace
export function daysToOvertake(leaderScore: number, leaderRate: number, score: number, rate: number) {
  const closing = rate - leaderRate;
  return closing > 0 ? Math.ceil((leaderScore - score + 1) / closing) : null;
}
