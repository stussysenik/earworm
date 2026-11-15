import { describe, expect, it } from 'vitest';
import { computeStreak, freezeCandidate, freezesAvailable, stampMonth } from '../streak';

const TZ = 0;
const at = (day: string, hour = 12) =>
  new Date(`${day}T${String(hour).padStart(2, '0')}:00:00Z`).getTime();

const gradePerDay = (day: string, n: number) =>
  Array.from({ length: n }, (_, i) => at(day, (i % 23) + 1) + i);

describe('computeStreak', () => {
  it('counts consecutive met days ending today', () => {
    const events = [
      ...gradePerDay('2026-11-13', 20),
      ...gradePerDay('2026-11-14', 20),
      ...gradePerDay('2026-11-15', 20),
    ];
    const result = computeStreak(events, 20, '2026-11-15', TZ);
    expect(result.current).toBe(3);
    expect(result.metToday).toBe(true);
    expect(result.best).toBe(3);
  });

  it('unmet today does not break the run', () => {
    const events = [
      ...gradePerDay('2026-11-13', 20),
      ...gradePerDay('2026-11-14', 20),
      ...gradePerDay('2026-11-15', 7), // below the 20-card goal
    ];
    const result = computeStreak(events, 20, '2026-11-15', TZ);
    expect(result.current).toBe(2);
    expect(result.metToday).toBe(false);
  });

  it('a missed day breaks current but not best', () => {
    const events = [
      ...gradePerDay('2026-11-12', 20),
      ...gradePerDay('2026-11-14', 20),
      ...gradePerDay('2026-11-15', 20),
    ];
    const result = computeStreak(events, 20, '2026-11-15', TZ);
    expect(result.current).toBe(2);
    expect(result.best).toBe(2);
  });

  it('best reflects an older longer run', () => {
    const events = [
      ...gradePerDay('2026-11-01', 20),
      ...gradePerDay('2026-11-02', 20),
      ...gradePerDay('2026-11-03', 20),
      ...gradePerDay('2026-11-04', 20),
      ...gradePerDay('2026-11-14', 20),
      ...gradePerDay('2026-11-15', 20),
    ];
    const result = computeStreak(events, 20, '2026-11-15', TZ);
    expect(result.current).toBe(2);
    expect(result.best).toBe(4);
  });

  it('frozen days bridge a missed day', () => {
    const events = [
      ...gradePerDay('2026-11-13', 20),
      ...gradePerDay('2026-11-15', 20),
    ];
    const result = computeStreak(events, 20, '2026-11-15', TZ, ['2026-11-14']);
    expect(result.current).toBe(3);
    expect(result.stamped).toEqual(['2026-11-13', '2026-11-14', '2026-11-15']);
  });
});

describe('freezesAvailable', () => {
  it('grants one freeze per 30-day window', () => {
    expect(freezesAvailable([], '2026-11-15')).toBe(1);
    expect(freezesAvailable(['2026-10-01'], '2026-11-15')).toBe(1);
    expect(freezesAvailable(['2026-11-05'], '2026-11-15')).toBe(0);
  });
});

describe('freezeCandidate', () => {
  const events = [...gradePerDay('2026-11-13', 20)];

  it('returns null with no stamped history', () => {
    expect(freezeCandidate([], 20, '2026-11-15', TZ)).toBeNull();
  });

  it('offers yesterday even when today is still open (freezing today would break the chain)', () => {
    expect(freezeCandidate(events, 20, '2026-11-15', TZ)).toBe('2026-11-14');
  });

  it('offers yesterday when today is already met', () => {
    const withTodayMet = [...events, ...gradePerDay('2026-11-15', 20)];
    expect(freezeCandidate(withTodayMet, 20, '2026-11-15', TZ)).toBe('2026-11-14');
  });
});

describe('stampMonth', () => {
  const events = [...gradePerDay('2026-11-10', 25), ...gradePerDay('2026-11-14', 20)];
  const cells = stampMonth(events, {
    year: 2026,
    month0: 10,
    goalPerDay: 20,
    tzOffsetMinutes: TZ,
    todayKey: '2026-11-15',
  });

  it('marks hit, miss, today-open and future correctly', () => {
    const byDay = new Map(cells.map((c) => [c.day, c.status]));
    expect(byDay.get(10)).toBe('hit');
    expect(byDay.get(11)).toBe('miss');
    expect(byDay.get(14)).toBe('hit');
    expect(byDay.get(15)).toBe('today-open');
    expect(byDay.get(16)).toBe('future');
  });

  it('emits one cell per calendar day', () => {
    expect(cells).toHaveLength(30);
  });

  it('frozen days render as hit', () => {
    const frozenCells = stampMonth(events, {
      year: 2026,
      month0: 10,
      goalPerDay: 20,
      tzOffsetMinutes: TZ,
      todayKey: '2026-11-15',
      frozenDays: ['2026-11-11'],
    });
    expect(frozenCells.find((c) => c.day === 11)?.status).toBe('hit');
  });
});


