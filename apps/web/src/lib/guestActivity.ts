import {
  computeStreakUpdate,
  getLocalDateInTimezone,
  type ContributionCategory,
  type ContributionRecord,
  type StreakState,
} from '@vexora/shared';

interface LocalActivityEntry extends ContributionRecord {
  sourceRef: string;
}

const STORAGE_KEY = 'vexora.guest.contributions.v1';
const STREAK_KEY = 'vexora.guest.streak.v1';

export function loadGuestContributions(): LocalActivityEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LocalActivityEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function loadGuestStreak(timezone = 'UTC'): StreakState {
  if (typeof window === 'undefined') {
    return {
      currentStreak: 0,
      longestStreak: 0,
      lastActiveDate: null,
      timezone,
      freezeTokens: 1,
    };
  }
  try {
    const raw = window.localStorage.getItem(STREAK_KEY);
    if (raw) return JSON.parse(raw) as StreakState;
  } catch {
    // Ignore parse error
  }
  return {
    currentStreak: 0,
    longestStreak: 0,
    lastActiveDate: null,
    timezone,
    freezeTokens: 1,
  };
}

/**
 * Records a meaningful local guest activity (deduplicated by category + sourceRef)
 * so it can optionally be migrated to a registered account with explicit consent.
 */
export function recordGuestContribution(
  category: ContributionCategory,
  sourceRef: string,
  points = 1,
  timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
): boolean {
  if (typeof window === 'undefined') return false;
  const entries = loadGuestContributions();
  if (entries.some((e) => e.category === category && e.sourceRef === sourceRef)) {
    return false;
  }

  const date = getLocalDateInTimezone(Date.now(), timezone);
  const nextEntries = [...entries, { date, category, sourceRef, points }];
  const prevStreak = loadGuestStreak(timezone);
  const nextStreak = computeStreakUpdate(prevStreak, date);

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(nextEntries));
    window.localStorage.setItem(STREAK_KEY, JSON.stringify(nextStreak));
  } catch {
    // Ignore quota errors
  }
  return true;
}

export function clearGuestContributions(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(STORAGE_KEY);
  window.localStorage.removeItem(STREAK_KEY);
}
