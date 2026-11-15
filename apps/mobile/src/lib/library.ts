// Drizzle reads the same earworm.db that lib/db.ts owns — queries only, never DDL.
import { asc, desc, eq, like, or } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { db } from './db';
import { fsrsCards, tracks } from './schema';

export interface LibraryTrack {
  trackId: string;
  title: string;
  artist: string;
  album: string;
  durationMs: number;
  addedAt: string;
  source: string;
  unavailable: boolean;
}

const columns = {
  trackId: tracks.trackId,
  title: tracks.title,
  artist: tracks.artist,
  album: tracks.album,
  durationMs: tracks.durationMs,
  addedAt: tracks.addedAt,
  source: tracks.source,
  unavailableAt: tracks.unavailableAt,
};

type Row = {
  trackId: string;
  title: string;
  artist: string;
  album: string;
  durationMs: number;
  addedAt: string;
  source: string;
  unavailableAt: string | null;
};

function toTrack(row: Row): LibraryTrack {
  return {
    trackId: row.trackId,
    title: row.title,
    artist: row.artist,
    album: row.album,
    durationMs: row.durationMs,
    addedAt: row.addedAt,
    source: row.source,
    unavailable: row.unavailableAt !== null,
  };
}

function library() {
  return drizzle(db());
}

// Newest saves first — added_at is Spotify's own saved timestamp, so the list
// reads like the library the person actually built.
export function listLibrary(search = '', limit = 5000): LibraryTrack[] {
  const term = search.trim();
  const query = library()
    .select(columns)
    .from(tracks)
    .where(
      term
        ? or(
            like(tracks.title, `%${term}%`),
            like(tracks.artist, `%${term}%`),
            like(tracks.album, `%${term}%`),
          )
        : undefined,
    )
    .orderBy(desc(tracks.addedAt), asc(tracks.artist))
    .limit(limit);

  return query.all().map(toTrack);
}

export function getTrack(trackId: string): LibraryTrack | null {
  const row = library().select(columns).from(tracks).where(eq(tracks.trackId, trackId)).get();
  return row ? toTrack(row) : null;
}

// Earliest card for the track; the detail screen shows it as "next review".
export function nextReviewFor(trackId: string): string | null {
  const row = library()
    .select({ due: fsrsCards.due })
    .from(fsrsCards)
    .where(eq(fsrsCards.trackId, trackId))
    .orderBy(asc(fsrsCards.due))
    .get();
  return row?.due ?? null;
}
