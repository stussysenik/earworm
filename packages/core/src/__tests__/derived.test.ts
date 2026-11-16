import { describe, expect, it } from 'vitest';
import { deckSource, normalizeTabOrder, promptRung } from '../derived';

describe('deckSource', () => {
  it('derives the source from the filter shape, not a stored type', () => {
    expect(deckSource({ weak: true })).toBe('weak');
    expect(deckSource({ playlistId: 'p1' })).toBe('playlist');
    expect(deckSource({})).toBe('filter');
    expect(deckSource({ genre: 'rock' } as { weak?: boolean })).toBe('filter');
  });
});

describe('promptRung', () => {
  it('prefers a synced line when one is ready', () => {
    expect(promptRung({ mode: 'lyrics', syncedReady: true, plainAvailable: true })).toBe('synced');
  });

  it('uses a plain line on its own rung, never as a timed bar', () => {
    expect(promptRung({ mode: 'lyrics', syncedReady: false, plainAvailable: true })).toBe('plain');
  });

  it('falls back to song id with no lyric at all', () => {
    expect(promptRung({ mode: 'lyrics', syncedReady: false, plainAvailable: false })).toBe('song');
    expect(promptRung({ mode: 'id', syncedReady: true, plainAvailable: true })).toBe('song');
  });
});

describe('normalizeTabOrder', () => {
  const defaults = ['today', 'decks', 'library', 'stats'];

  it('falls back to defaults for missing or malformed values', () => {
    expect(normalizeTabOrder(undefined, defaults)).toEqual(defaults);
    expect(normalizeTabOrder('today', defaults)).toEqual(defaults);
  });

  it('drops unknown and duplicate routes, then appends any missing defaults', () => {
    expect(normalizeTabOrder(['stats', 'bogus', 'today', 'stats'], defaults)).toEqual([
      'stats',
      'today',
      'decks',
      'library',
    ]);
  });

  it('keeps a complete valid order unchanged', () => {
    const order = ['library', 'today', 'stats', 'decks'];
    expect(normalizeTabOrder(order, defaults)).toEqual(order);
  });
});
