import { dayKey, shiftDayKey } from './events';

// Streak is a projection over graded day-keys — no stored counter to drift (design.md §M5).
export interface StreakResult {
  /** Consecutive met days. Today counts only if already met; an unmet today does not break the run. */
  current: number;
  best: number;
  metToday: boolean;
  /** Met day-keys, sorted ascending (includes frozen days). */
  stamped: string[];
}

function metDays(
  gradedAts: readonly number[],
  goalPerDay: number,
  tzOffsetMinutes: number,
  frozenDays: readonly string[],
): string[] {
  const countByDay = new Map<string, number>();
  for (const ts of gradedAts) {
    const key = dayKey(ts, tzOffsetMinutes);
    countByDay.set(key, (countByDay.get(key) ?? 0) + 1);
  }
  const keys = new Set<string>([...countByDay.keys(), ...frozenDays]);
  const frozen = new Set(frozenDays);
  return [...keys]
    .filter((key) => frozen.has(key) || (countByDay.get(key) ?? 0) >= goalPerDay)
    .sort();
}

export function computeStreak(
  gradedAts: readonly number[],
  goalPerDay: number,
  today: string,
  tzOffsetMinutes: number,
  frozenDays: readonly string[] = [],
): StreakResult {
  const stamped = metDays(gradedAts, goalPerDay, tzOffsetMinutes, frozenDays);

  const stampedSet = new Set(stamped);
  let best = 0;
  let run = 0;
  for (const key of stamped) {
    run = stampedSet.has(shiftDayKey(key, -1)) ? run + 1 : 1;
    best = Math.max(best, run);
  }

  const metToday = stampedSet.has(today);
  const anchor = metToday ? today : shiftDayKey(today, -1);
  let current = 0;
  for (let k = anchor; stampedSet.has(k); k = shiftDayKey(k, -1)) {
    current += 1;
  }

  return { current, best, metToday, stamped };
}

export type DayStatus =
  | 'hit'
  | 'miss'
  | 'today-open'
  | 'today-hit'
  | 'future';

export interface StampCell {
  day: number;
  status: DayStatus;
}

// Month grid for the stamp card: hit = goal met (or frozen), miss = elapsed unmet day.
export function stampMonth(
  gradedAts: readonly number[],
  opts: {
    year: number;
    month0: number;
    goalPerDay: number;
    tzOffsetMinutes: number;
    todayKey: string;
    frozenDays?: readonly string[];
  },
): StampCell[] {
  const { year, month0, goalPerDay, tzOffsetMinutes, todayKey } = opts;
  const frozenDays = opts.frozenDays ?? [];
  const daysInMonth = new Date(Date.UTC(year, month0 + 1, 0)).getUTCDate();
  const prefix = `${year}-${String(month0 + 1).padStart(2, '0')}`;
  const countByDay = new Map<string, number>();
  for (const ts of gradedAts) {
    const key = dayKey(ts, tzOffsetMinutes);
    if (key.startsWith(prefix)) countByDay.set(key, (countByDay.get(key) ?? 0) + 1);
  }
  const frozen = new Set(frozenDays);
  const cells: StampCell[] = [];
  for (let day = 1; day <= daysInMonth; day += 1) {
    const key = `${prefix}-${String(day).padStart(2, '0')}`;
    if (key > todayKey) {
      cells.push({ day, status: 'future' });
      continue;
    }
    const met = (countByDay.get(key) ?? 0) >= goalPerDay || frozen.has(key);
    if (key === todayKey) cells.push({ day, status: met ? 'today-hit' : 'today-open' });
    else cells.push({ day, status: met ? 'hit' : 'miss' });
  }
  return cells;
}

/** One freeze is consumable per 30 days; keys are the frozen day, not the tap time. */
export function freezesAvailable(
  frozenDays: readonly string[],
  todayKey: string,
): number {
  const today = Date.parse(`${todayKey}T00:00:00Z`);
  const recent = frozenDays.some((key) => {
    const ageDays = (today - Date.parse(`${key}T00:00:00Z`)) / 86_400_000;
    return ageDays >= 0 && ageDays < 30;
  });
  return recent ? 0 : 1;
}

// The freeze repairs the most recent unmet day strictly before today; if every
// earlier day is met and today is unmet, today itself is the repair. Freezing the
// older hole maximizes chain continuity (the run anchors at the last met day) and
// never looks before the first stamped day.
export function freezeCandidate(
  gradedAts: readonly number[],
  goalPerDay: number,
  today: string,
  tzOffsetMinutes: number,
  frozenDays: readonly string[] = [],
): string | null {
  const stamped = metDays(gradedAts, goalPerDay, tzOffsetMinutes, frozenDays);
  if (stamped.length === 0) return null;
  const stampedSet = new Set(stamped);
  const floor = stamped[0];
  for (let i = 1; i <= 3650; i += 1) {
    const key = shiftDayKey(today, -i);
    if (key < floor) break;
    if (!stampedSet.has(key)) return key;
  }
  return stampedSet.has(today) ? null : today;
}
