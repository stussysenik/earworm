import { describe, expect, it } from 'vitest';
import {
  applyGrade,
  createCard,
  formatInterval,
  isDue,
  previewSchedule,
} from '../fsrs';

const NOW = new Date('2026-11-15T14:00:00Z');

describe('createCard', () => {
  it('produces a JSON-safe serialization that round-trips', () => {
    const card = createCard(NOW);
    expect(() => JSON.parse(JSON.stringify(card))).not.toThrow();
    expect(isDue(card, NOW)).toBe(true);
  });
});

describe('previewSchedule', () => {
  const card = createCard(NOW);
  const preview = previewSchedule(card, NOW);

  it('returns a preview for every grade', () => {
    expect(Object.keys(preview).sort()).toEqual(['again', 'easy', 'good', 'hard']);
  });

  it('new-card intervals are monotonic: again < hard < good < easy', () => {
    expect(preview.again.intervalMs).toBeLessThan(preview.hard.intervalMs);
    expect(preview.hard.intervalMs).toBeLessThan(preview.good.intervalMs);
    expect(preview.good.intervalMs).toBeLessThan(preview.easy.intervalMs);
  });

  it('previews are deterministic for a fixed clock', () => {
    const again = previewSchedule(card, NOW);
    expect(again).toEqual(preview);
  });
});

describe('applyGrade', () => {
  it('advances the card without mutating the input', () => {
    const card = createCard(NOW);
    const before = JSON.stringify(card);
    const { card: next } = applyGrade(card, 'good', NOW);
    expect(JSON.stringify(card)).toBe(before);
    expect(next.reps).toBe(1);
    expect(new Date(next.due).getTime()).toBeGreaterThan(NOW.getTime());
  });

  it('again returns the card to a near-term due time', () => {
    const card = createCard(NOW);
    const { card: next } = applyGrade(card, 'again', NOW);
    const minutesUntilDue = (new Date(next.due).getTime() - NOW.getTime()) / 60_000;
    expect(minutesUntilDue).toBeLessThan(60);
  });
});

describe('formatInterval', () => {
  it('uses the comp notation: minutes, hours, days, weeks', () => {
    expect(formatInterval(6 * 60_000)).toBe('6M');
    expect(formatInterval(10 * 60_000)).toBe('10M');
    expect(formatInterval(3 * 3_600_000)).toBe('3H');
    expect(formatInterval(4 * 86_400_000)).toBe('4D');
    expect(formatInterval(14 * 86_400_000)).toBe('2W');
  });
});
