// Pure derivations behind the deck-first design. Why here: they are decisions
// over data the app already stores, so they belong with the other domain rules
// and can be tested without a device or a database.

export type DeckSource = 'filter' | 'playlist' | 'weak';

/** A deck's source comes from its filter shape, never from a stored type. */
export function deckSource(filter: { weak?: boolean; playlistId?: string }): DeckSource {
  if (filter.weak) return 'weak';
  if (filter.playlistId) return 'playlist';
  return 'filter';
}

export type PromptRung = 'synced' | 'plain' | 'song';

/**
 * A lyric prompt degrades by rung. Plain text is never dressed as a timed bar:
 * if sync is unavailable it stays on its own rung, and the song-id rung carries
 * no lyric at all.
 */
export function promptRung(input: {
  mode: 'id' | 'lyrics';
  syncedReady: boolean;
  plainAvailable: boolean;
}): PromptRung {
  if (input.mode !== 'lyrics') return 'song';
  if (input.syncedReady) return 'synced';
  if (input.plainAvailable) return 'plain';
  return 'song';
}

/** Tab order is a preference: unknown or duplicated routes never reach the bar. */
export function normalizeTabOrder(value: unknown, defaults: readonly string[]): string[] {
  const valid = new Set(defaults);
  if (!Array.isArray(value)) return [...defaults];
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const item of value) {
    if (typeof item === 'string' && valid.has(item) && !seen.has(item)) {
      seen.add(item);
      kept.push(item);
    }
  }
  for (const name of defaults) if (!seen.has(name)) kept.push(name);
  return kept;
}
