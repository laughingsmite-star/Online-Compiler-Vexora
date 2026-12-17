export type ContributionCategory =
  | 'submission'
  | 'lesson'
  | 'challenge'
  | 'project_update'
  | 'visualization'
  | 'match';

export interface ContributionRecord {
  date: string; // YYYY-MM-DD
  category: ContributionCategory;
  points: number;
}

export interface StreakState {
  currentStreak: number;
  longestStreak: number;
  lastActiveDate: string | null;
  timezone: string;
  freezeTokens: number;
}

export interface HeatmapDay {
  date: string;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
  byCategory: Partial<Record<ContributionCategory, number>>;
}

export interface ContributionSummary {
  year: number;
  days: HeatmapDay[];
  totalContributions: number;
  activeDays: number;
  weeklyTotal: number;
  monthlyTotals: number[];
  personalBestDay: { date: string; count: number } | null;
}

/**
 * Returns YYYY-MM-DD in the user's configured IANA timezone.
 */
export function getLocalDateInTimezone(
  timestampMs: number,
  timezone: string = 'UTC'
): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(new Date(timestampMs));
  } catch {
    return new Date(timestampMs).toISOString().slice(0, 10);
  }
}

export function diffCalendarDays(earlierYmd: string, laterYmd: string): number {
  const a = Date.parse(`${earlierYmd}T00:00:00Z`);
  const b = Date.parse(`${laterYmd}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

/**
 * Fair, timezone-aware streak progression with optional 1-day grace freeze token.
 */
export function computeStreakUpdate(
  prev: StreakState,
  activityDateYmd: string
): StreakState {
  if (!prev.lastActiveDate) {
    return {
      ...prev,
      currentStreak: 1,
      longestStreak: Math.max(1, prev.longestStreak),
      lastActiveDate: activityDateYmd,
    };
  }

  const gap = diffCalendarDays(prev.lastActiveDate, activityDateYmd);
  if (gap <= 0) {
    return prev;
  }
  if (gap === 1) {
    const nextCurrent = prev.currentStreak + 1;
    return {
      ...prev,
      currentStreak: nextCurrent,
      longestStreak: Math.max(prev.longestStreak, nextCurrent),
      lastActiveDate: activityDateYmd,
    };
  }
  if (gap === 2 && prev.freezeTokens > 0) {
    const nextCurrent = prev.currentStreak + 1;
    return {
      ...prev,
      currentStreak: nextCurrent,
      longestStreak: Math.max(prev.longestStreak, nextCurrent),
      lastActiveDate: activityDateYmd,
      freezeTokens: prev.freezeTokens - 1,
    };
  }

  return {
    ...prev,
    currentStreak: 1,
    longestStreak: Math.max(prev.longestStreak, 1),
    lastActiveDate: activityDateYmd,
  };
}

export function calculateLevelFromXp(xp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
} {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = Math.floor(Math.sqrt(safeXp / 50)) + 1;
  const currentFloor = 50 * Math.pow(level - 1, 2);
  const nextFloor = 50 * Math.pow(level, 2);
  return {
    level,
    currentLevelXp: safeXp - currentFloor,
    nextLevelXp: nextFloor - currentFloor,
  };
}

export function buildContributionCalendar(
  records: ContributionRecord[],
  year: number,
  referenceDateYmd?: string
): ContributionSummary {
  const dayMap = new Map<
    string,
    { count: number; byCategory: Partial<Record<ContributionCategory, number>> }
  >();

  for (const rec of records) {
    if (!rec.date.startsWith(`${year}-`)) continue;
    const prev = dayMap.get(rec.date) ?? { count: 0, byCategory: {} };
    prev.count += rec.points;
    prev.byCategory[rec.category] = (prev.byCategory[rec.category] ?? 0) + rec.points;
    dayMap.set(rec.date, prev);
  }

  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year, 11, 31);
  const days: HeatmapDay[] = [];
  const monthlyTotals = Array.from({ length: 12 }, () => 0);
  let totalContributions = 0;
  let activeDays = 0;
  let personalBestDay: { date: string; count: number } | null = null;

  for (let t = start; t <= end; t += 86_400_000) {
    const dt = new Date(t);
    const ymd = dt.toISOString().slice(0, 10);
    const month = dt.getUTCMonth();
    const entry = dayMap.get(ymd);
    const count = entry?.count ?? 0;

    let level: 0 | 1 | 2 | 3 | 4 = 0;
    if (count >= 10) level = 4;
    else if (count >= 6) level = 3;
    else if (count >= 3) level = 2;
    else if (count >= 1) level = 1;

    if (count > 0) {
      activeDays += 1;
      totalContributions += count;
      monthlyTotals[month] = (monthlyTotals[month] ?? 0) + count;
      if (!personalBestDay || count > personalBestDay.count) {
        personalBestDay = { date: ymd, count };
      }
    }

    days.push({
      date: ymd,
      count,
      level,
      byCategory: entry?.byCategory ?? {},
    });
  }

  const ref = referenceDateYmd ?? `${year}-12-31`;
  let weeklyTotal = 0;
  for (const d of days) {
    const diff = diffCalendarDays(d.date, ref);
    if (diff >= 0 && diff < 7) {
      weeklyTotal += d.count;
    }
  }

  return {
    year,
    days,
    totalContributions,
    activeDays,
    weeklyTotal,
    monthlyTotals,
    personalBestDay,
  };
}
