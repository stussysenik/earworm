// Session rules live in meta so a session can be rebuilt exactly after a
// crash. Setup edits them; the active review screen only reads them.
import { getDueCards, getSegmentStrategy, getSetting, type DueRow } from './db';
import { getActiveDeck, type Deck } from './decks';
import { trackMatchesGenre } from './genres';
import { genrePredicate, SESSION_LIMIT, type OrderMode } from '@earworm/core';

export const ORDER_MODES: readonly OrderMode[] = ['due', 'random', 'hardest', 'newest'];
export const SNIPPET_OPTIONS = [10, 15, 20, 30] as const;
export const LYRIC_LINE_OPTIONS = [1, 2, 4] as const;
export const SEGMENT_OPTIONS = ['All', 'First', 'Second', 'Third'] as const;

export type PromptMode = 'id' | 'lyrics';

export function orderFromSetting(value: string | undefined): OrderMode {
  return ORDER_MODES.includes(value as OrderMode) ? (value as OrderMode) : 'due';
}

export function modeFromSetting(value: string | undefined): PromptMode {
  return value === 'lyrics' ? 'lyrics' : 'id';
}

export function readOrder(): OrderMode {
  return orderFromSetting(getSetting('review.order', 'due'));
}

export function readMode(): PromptMode {
  return modeFromSetting(getSetting('review.mode', 'id'));
}

// 'all' keeps the strategy's rule; a chosen index narrows every track to that
// musical segment, so the count shown in setup is the queue review will use.
export function readSegment(): number | undefined {
  const value = getSetting('review.segment', 'all');
  const index = SEGMENT_OPTIONS.indexOf(value as (typeof SEGMENT_OPTIONS)[number]);
  return index > 0 ? index - 1 : undefined;
}

// The deck is the only filter source; order is applied after it. Both setup
// and the active screen build from this one function so the due count shown
// before START is the queue the session will actually use.
export function buildSessionQueue(
  order: OrderMode = readOrder(),
  limit: number = SESSION_LIMIT,
): DueRow[] {
  const deck = getActiveDeck();
  const filter = deck?.filter ?? null;
  return getDueCards(new Date(), getSegmentStrategy(), limit, {
    order,
    filter,
    genreMatch: genrePredicate(filter?.genre, trackMatchesGenre),
    segmentIndex: readSegment(),
  });
}

export function countSessionDue(): number {
  return buildSessionQueue('due').length;
}

export function sessionFacts(
  deck: Deck | null,
  mode: PromptMode,
  order: OrderMode,
  snippetSeconds: number,
  lyricLines = 2,
): string {
  return [
    mode === 'lyrics' ? `LYRICS ×${lyricLines}` : 'SONG ID',
    deck?.name.toUpperCase() ?? 'ALL TRACKS',
    `${snippetSeconds}S`,
    order.toUpperCase(),
  ].join(' · ');
}
