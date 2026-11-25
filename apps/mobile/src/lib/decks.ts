// Decks — a deck is a named preset over the review engine, not a copy of
// anything. Stored in the decks table; the active one lives in meta.
import {
  deckSource,
  genrePredicate,
  SESSION_LIMIT,
  type DeckSource,
} from '@earworm/core';
import {
  createDeckRow,
  deleteDeckRow,
  getDueCards,
  getSetting,
  listDeckRows,
  listPlaylistTrackIds,
  listPlaylists,
  listTrackFacets,
  listWeakTrackIds,
  matchesDeckFilter,
  setSetting,
  updateDeckRow,
  type DeckFilter,
} from './db';
import type { OrderMode, SegmentStrategy } from '@earworm/core';
import { releaseYear } from './format';
import { trackMatchesGenre } from './genres';

export { deckSource };
export type { DeckSource };

export function sourceGlyph(source: DeckSource): string {
  return source === 'weak' ? 'W' : source === 'playlist' ? 'P' : 'F';
}

// Per-deck due count comes from the same due queue the session uses, so the
// number on the row is the number a tap will actually study.
export function dueForDeck(
  filter: DeckFilter,
  strategy: SegmentStrategy,
  now: Date = new Date(),
): number {
  return getDueCards(now, strategy, SESSION_LIMIT, {
    filter,
    genreMatch: genrePredicate(filter.genre, trackMatchesGenre),
  }).length;
}

export const DECK_ACTIVE_KEY = 'activeDeckId';

// A playlist deck is a Spotify playlist mirrored into a deck — the id is a
// reference, not a stored row, so it follows Spotify on the next playlist sync.
export const PLAYLIST_DECK_PREFIX = 'playlist:';

export function playlistDeckId(playlistId: string): string {
  return `${PLAYLIST_DECK_PREFIX}${playlistId}`;
}

export type DeckDefaultMode = 'id' | 'lyrics';

export interface Deck {
  id: string;
  name: string;
  filter: DeckFilter;
  orderMode: OrderMode;
  defaultMode: DeckDefaultMode;
  createdAt: string;
}

const ORDER_MODES: readonly OrderMode[] = ['due', 'random', 'hardest', 'newest'];

function asOrderMode(value: string | undefined): OrderMode {
  return ORDER_MODES.includes(value as OrderMode) ? (value as OrderMode) : 'due';
}

function parseDeck(row: ReturnType<typeof listDeckRows>[number]): Deck {
  let filter: DeckFilter = {};
  try {
    const parsed = JSON.parse(row.filter_json);
    if (parsed && typeof parsed === 'object') filter = parsed as DeckFilter;
  } catch {
    // A broken filter row degrades to "everything", never to a crash.
  }
  return {
    id: row.id,
    name: row.name,
    filter,
    orderMode: asOrderMode(row.order_mode),
    defaultMode: row.default_mode === 'lyrics' ? 'lyrics' : 'id',
    createdAt: row.created_at,
  };
}

export function listDecks(): Deck[] {
  return listDeckRows().map(parseDeck);
}

export function createDeck(input: {
  name: string;
  filter: DeckFilter;
  orderMode: OrderMode;
  defaultMode: DeckDefaultMode;
}): Deck {
  const name = input.name.trim();
  if (!name) throw new Error('Decks need a name.');
  const row = createDeckRow(name, JSON.stringify(input.filter), input.orderMode, input.defaultMode);
  return parseDeck(row);
}

export function updateDeck(
  id: string,
  input: { name: string; filter: DeckFilter; orderMode: OrderMode; defaultMode: DeckDefaultMode },
): Deck | null {
  const name = input.name.trim();
  if (!name) throw new Error('Decks need a name.');
  const row = listDeckRows().find((item) => item.id === id);
  if (!row) return null;
  updateDeckRow(id, {
    name,
    filterJson: JSON.stringify(input.filter),
    orderMode: input.orderMode,
    defaultMode: input.defaultMode,
  });
  return parseDeck({ ...row, name, filter_json: JSON.stringify(input.filter), order_mode: input.orderMode, default_mode: input.defaultMode });
}

export function removeDeck(id: string): void {
  deleteDeckRow(id);
  if (getSetting(DECK_ACTIVE_KEY) === id) setSetting(DECK_ACTIVE_KEY, '');
}

export function getActiveDeckId(): string | null {
  const id = getSetting(DECK_ACTIVE_KEY, '');
  return id ? id : null;
}

export function getActiveDeck(): Deck | null {
  const id = getActiveDeckId();
  if (!id) return null;
  if (id.startsWith(PLAYLIST_DECK_PREFIX)) {
    const playlistId = id.slice(PLAYLIST_DECK_PREFIX.length);
    const playlist = listPlaylists().find((row) => row.id === playlistId);
    if (!playlist) return null;
    return {
      id,
      name: playlist.name,
      filter: { playlistId },
      orderMode: 'due',
      defaultMode: 'id',
      createdAt: playlist.synced_at ?? '',
    };
  }
  return listDecks().find((deck) => deck.id === id) ?? null;
}

// Selecting a deck also applies its order and prompt mode — a deck is an
// entire preset, not just a filter. Playlist decks carry no preset; they keep
// the user's current order and mode.
export function setActiveDeck(id: string | null): void {
  setSetting(DECK_ACTIVE_KEY, id ?? '');
  if (!id || id.startsWith(PLAYLIST_DECK_PREFIX)) return;
  const deck = listDecks().find((entry) => entry.id === id);
  if (deck) {
    setSetting('review.order', deck.orderMode);
    setSetting('review.mode', deck.defaultMode);
  }
}

export interface PlaylistDeck extends Deck {
  trackCount: number;
  ownerName: string;
}

export function listPlaylistDecks(): PlaylistDeck[] {
  return listPlaylists().map((playlist) => ({
    id: playlistDeckId(playlist.id),
    name: playlist.name,
    filter: { playlistId: playlist.id },
    orderMode: 'due',
    defaultMode: 'id',
    createdAt: playlist.synced_at ?? '',
    trackCount: playlist.track_count,
    ownerName: playlist.owner_name,
  }));
}

export function countDeckMatches(filter: DeckFilter): number {
  const genre = filter.genre;
  const genreMatch = (ids: string[]) => trackMatchesGenre(ids, genre ?? '');
  const playlistIds = filter.playlistId ? new Set(listPlaylistTrackIds(filter.playlistId)) : null;
  const playlistMatch = playlistIds ? (id: string) => playlistIds.has(id) : undefined;
  const weakIds = filter.weak ? listWeakTrackIds() : null;
  return listTrackFacets().filter(
    (row) =>
      matchesDeckFilter(row, filter, genre ? genreMatch : undefined, playlistMatch) &&
      (!weakIds || weakIds.has(row.track_id)),
  ).length;
}

// A deck name is optional: the filter already says what the deck is. This is
// what the old form forced a person to retype before CREATE would enable.
export function autoDeckName(filter: DeckFilter, playlistName?: string | null): string {
  if (playlistName) return playlistName;
  const parts: string[] = [];
  if (filter.weak) parts.push('WEAK SPOTS');
  if (filter.decade !== undefined) parts.push(`${filter.decade}S`);
  if (filter.releaseFrom !== undefined || filter.releaseTo !== undefined) {
    parts.push(`${filter.releaseFrom ?? '…'}–${filter.releaseTo ?? '…'}`);
  }
  if (filter.genre) parts.push(filter.genre.toUpperCase());
  if (filter.artist) parts.push(filter.artist.trim().toUpperCase());
  if (filter.album) parts.push(filter.album.trim().toUpperCase());
  return parts.length > 0 ? parts.join(' · ') : 'FULL LIBRARY';
}

export function describeDeck(filter: DeckFilter, playlistName?: string | null): string {
  if (filter.playlistId) {
    return playlistName ? `playlist: ${playlistName}` : 'spotify playlist';
  }
  const parts: string[] = [];
  if (filter.weak) parts.push('weak spots');
  if (filter.decade !== undefined) parts.push(`${filter.decade}s`);
  if (filter.releaseFrom !== undefined || filter.releaseTo !== undefined) {
    parts.push(`${filter.releaseFrom ?? '…'}–${filter.releaseTo ?? '…'}`);
  }
  if (filter.genre) parts.push(filter.genre);
  if (filter.artist) parts.push(`artist: ${filter.artist}`);
  if (filter.album) parts.push(`album: ${filter.album}`);
  return parts.length > 0 ? parts.join(' · ') : 'Everything in the library';
}

export function decadeFacets(): Array<{ decade: number; count: number }> {
  const counts = new Map<number, number>();
  for (const row of listTrackFacets()) {
    const year = releaseYear(row.release_date);
    if (year === null) continue;
    const decade = Math.floor(year / 10) * 10;
    counts.set(decade, (counts.get(decade) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([decade, count]) => ({ decade, count }));
}
