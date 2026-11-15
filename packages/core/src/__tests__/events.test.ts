import { describe, expect, it } from 'vitest';
import { dayKey, parseReviewEvent, shiftDayKey } from '../events';

describe('reviewEventSchema', () => {
  const valid = {
    id: 'evt-1',
    trackId: 'track-1',
    segmentIndex: 0,
    grade: 'good',
    gradedAt: Date.UTC(2026, 10, 15, 14, 0, 0),
    audioSource: 'youtube',
    strategy: 'one-per-song',
  };

  it('accepts a well-formed event', () => {
    expect(parseReviewEvent(valid).trackId).toBe('track-1');
  });

  it('rejects unknown grades and negative segment indices', () => {
    expect(() => parseReviewEvent({ ...valid, grade: 'perfect' })).toThrow();
    expect(() => parseReviewEvent({ ...valid, segmentIndex: -1 })).toThrow();
  });
});

describe('dayKey', () => {
  // 2026-11-15T02:30:00Z is the previous local day in Los Angeles (UTC-8).
  const ts = Date.UTC(2026, 10, 15, 2, 30);

  it('keys by local day, not UTC day', () => {
    expect(dayKey(ts, 0)).toBe('2026-11-15');
    expect(dayKey(ts, 480)).toBe('2026-11-14');
  });

  it('handles local times ahead of UTC (negative getTimezoneOffset)', () => {
    // getTimezoneOffset is -330 for IST; local is utc + 5.5h.
    expect(dayKey(Date.UTC(2026, 10, 15, 20, 0), -330)).toBe('2026-11-16');
  });
});

describe('shiftDayKey', () => {
  it('walks backwards across month and year boundaries', () => {
    expect(shiftDayKey('2026-11-01', -1)).toBe('2026-10-31');
    expect(shiftDayKey('2026-01-01', -1)).toBe('2025-12-31');
    expect(shiftDayKey('2026-11-15', 1)).toBe('2026-11-16');
  });
});
