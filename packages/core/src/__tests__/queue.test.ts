import { describe, expect, it } from 'vitest';
import { interleave, orderQueue, shuffle, type QueueCard } from '../queue';

const card = (
  trackId: string,
  dueMs: number,
  addedAt: string,
  stability: number | null = null,
  difficulty = 5,
): QueueCard => ({ trackId, dueMs, addedAt, stability, difficulty });

describe('shuffle', () => {
  it('is a permutation and never mutates the input', () => {
    const input = [1, 2, 3, 4, 5];
    const out = shuffle(input, () => 0.5);
    expect(out).toHaveLength(5);
    expect([...out].sort()).toEqual([1, 2, 3, 4, 5]);
    expect(input).toEqual([1, 2, 3, 4, 5]);
  });
});

const adjacencies = (rows: Array<{ trackId: string }>) => {
  let count = 0;
  for (let i = 1; i < rows.length; i += 1) {
    if (rows[i].trackId === rows[i - 1].trackId) count += 1;
  }
  return count;
};

describe('interleave', () => {
  it('reaches zero adjacency when the multiset allows it', () => {
    const rows = [
      card('a', 1, '2026-01-01'),
      card('a', 2, '2026-01-02'),
      card('b', 3, '2026-01-03'),
      card('b', 4, '2026-01-04'),
    ];
    expect(adjacencies(interleave(rows))).toBe(0);
  });

  it('hits the mathematical floor on extreme skew (max − other − 1)', () => {
    const rows = [
      ...Array.from({ length: 4 }, (_, i) => card('a', i, '2026-01-01')),
      card('b', 10, '2026-01-02'),
    ];
    expect(adjacencies(interleave(rows))).toBe(4 - 1 - 1);
  });

  it('is a permutation', () => {
    const rows = [card('a', 1, '2026'), card('b', 2, '2026'), card('a', 3, '2026')];
    expect([...interleave(rows)].map((r) => r.trackId).sort()).toEqual(['a', 'a', 'b']);
  });
});

describe('orderQueue', () => {
  const a = card('a', 50, '2026-01-01', 10, 4);
  const b = card('b', 10, '2026-06-01', 2, 8);
  const fresh = card('c', 99, '2026-03-01', null, 5);

  it('due sorts by dueMs ascending', () => {
    expect(orderQueue([a, b, fresh], 'due').map((c) => c.trackId)).toEqual(['b', 'a', 'c']);
  });

  it('newest sorts by addedAt descending', () => {
    expect(orderQueue([a, b, fresh], 'newest').map((c) => c.trackId)).toEqual([
      'b',
      'c',
      'a',
    ]);
  });

  it('hardest puts unproven cards first, then lowest stability', () => {
    expect(orderQueue([a, b, fresh], 'hardest').map((c) => c.trackId)).toEqual([
      'c',
      'b',
      'a',
    ]);
  });

  it('random achieves the optimal adjacency floor for the multiset', () => {
    // Balanced: zero adjacency required.
    const balanced = [
      ...Array.from({ length: 4 }, (_, i) => card('a', i, '2026-01-01')),
      ...Array.from({ length: 4 }, (_, i) => card('b', i, '2026-01-02')),
    ];
    for (const seed of [0.1, 0.37, 0.73, 0.99]) {
      expect(adjacencies(orderQueue(balanced, 'random', () => seed))).toBe(0);
    }
    // Skewed: floor is 6 − 4 − 1 = 1, and interleave must hit it.
    const heavy = [
      ...Array.from({ length: 6 }, (_, i) => card('a', i, '2026-01-01')),
      ...Array.from({ length: 4 }, (_, i) => card('b', i, '2026-01-02')),
    ];
    const out = orderQueue(heavy, 'random', () => 0.5);
    expect(adjacencies(out)).toBe(6 - 4 - 1);
  });
});
