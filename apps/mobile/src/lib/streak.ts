import {
  computeStreak,
  dayKey,
  freezeCandidate,
  freezesAvailable,
  stampMonth,
} from '@earworm/core';
import { getDailyGoal, getSetting, gradedTimestamps, setSetting } from './db';

// Frozen days are the day-keys the freeze was applied to (not tap times) —
// one consumable per 30 days, keyed by the day protected (design.md §M5).
export function getFrozenDays(): string[] {
  try {
    const parsed: unknown = JSON.parse(getSetting('freezeDays', '[]'));
    return Array.isArray(parsed)
      ? parsed.filter((key): key is string => typeof key === 'string')
      : [];
  } catch {
    return [];
  }
}

export function freezeState(goal = getDailyGoal()) {
  const now = new Date();
  const tz = now.getTimezoneOffset();
  const todayKey = dayKey(now.getTime(), tz);
  const events = gradedTimestamps();
  const frozenDays = getFrozenDays();
  return {
    frozenDays,
    todayKey,
    tz,
    events,
    available: freezesAvailable(frozenDays, todayKey),
    candidate: freezeCandidate(events, goal, todayKey, tz, frozenDays),
    cells: stampMonth(events, {
      year: now.getFullYear(),
      month0: now.getMonth(),
      goalPerDay: goal,
      tzOffsetMinutes: tz,
      todayKey,
      frozenDays,
    }),
    stamped: computeStreak(events, goal, todayKey, tz, frozenDays),
  };
}

export function consumeFreeze(goal = getDailyGoal()): boolean {
  const state = freezeState(goal);
  if (state.available !== 1 || !state.candidate) return false;
  const next = [...state.frozenDays, state.candidate];
  setSetting('freezeDays', JSON.stringify(next));
  return true;
}

export function computeStreakOf(goal = getDailyGoal()) {
  return freezeState(goal).stamped;
}
