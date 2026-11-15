// Drizzle reads the same earworm.db that lib/db.ts owns — queries only, never DDL.
import { and, asc, desc, eq, like, or, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/expo-sqlite';
import { db } from './db';
import { fsrsCards, tracks } from './schema';

export interface LibraryTrack {
  trackId: string;
  title: string;
  artist: string;
  album: string;
  artworkUrl: string | null;
  durationMs: number;
  addedAt: string;
  source: string;
  unavailable: boolean;
}

export interface ArtistSummary {
  name: string;
  total: number;
  newest: string;
  artworkUrl: string | null;
}

export interface AlbumSummary {
  album: string;
  artist: string;
  total: number;
  newest: string;
  artworkUrl: string | null;
}

export type LibrarySort = 'newest' | 'title';

const columns = {
  trackId: tracks.trackId,
  title: tracks.title,
  artist: tracks.artist,
  album: tracks.album,
  artworkUrl: tracks.artworkUrl,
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
  artworkUrl: string | null;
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
    artworkUrl: row.artworkUrl,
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
export function listLibrary(
  search = '',
  sort: LibrarySort = 'newest',
  limit = 5000,
): LibraryTrack[] {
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
    .orderBy(
      ...(sort === 'title' ? [asc(tracks.title)] : [desc(tracks.addedAt), asc(tracks.artist)]),
    )
    .limit(limit);

  return query.all().map(toTrack);
}

export function getTrack(trackId: string): LibraryTrack | null {
  const row = library().select(columns).from(tracks).where(eq(tracks.trackId, trackId)).get();
  return row ? toTrack(row) : null;
}

// Cover from the artist's most recent save, so the tile matches what they
// listened to last — not whatever max() happened to pick.
const newestArtwork = sql<string | null>`(
  SELECT t2.artwork_url FROM tracks t2
  WHERE t2.artist = ${tracks.artist}
  ORDER BY t2.added_at DESC LIMIT 1
)`;

export function listArtists(search = ''): ArtistSummary[] {
  const term = search.trim();
  return library()
    .select({
      name: tracks.artist,
      total: sql<number>`count(*)`,
      newest: sql<string>`max(${tracks.addedAt})`,
      artworkUrl: newestArtwork,
    })
    .from(tracks)
    .where(term ? like(tracks.artist, `%${term}%`) : undefined)
    .groupBy(tracks.artist)
    .orderBy(asc(tracks.artist))
    .all();
}

// Grouped by album name alone: compilations and features carry different track
// artists, and splitting them would shatter one cover into many tiles.
export function listAlbums(search = ''): AlbumSummary[] {
  const term = search.trim();
  const named = sql`${tracks.album} <> ''`;
  return library()
    .select({
      album: tracks.album,
      artist: sql<string>`min(${tracks.artist})`,
      total: sql<number>`count(*)`,
      newest: sql<string>`max(${tracks.addedAt})`,
      artworkUrl: sql<string | null>`max(${tracks.artworkUrl})`,
    })
    .from(tracks)
    .where(
      term
        ? and(named, or(like(tracks.album, `%${term}%`), like(tracks.artist, `%${term}%`)))
        : named,
    )
    .groupBy(tracks.album)
    .orderBy(desc(sql`max(${tracks.addedAt})`))
    .all();
}

export function listByArtist(name: string): LibraryTrack[] {
  return library()
    .select(columns)
    .from(tracks)
    .where(eq(tracks.artist, name))
    .orderBy(desc(tracks.addedAt))
    .all()
    .map(toTrack);
}

export function listByAlbum(album: string): LibraryTrack[] {
  return library()
    .select(columns)
    .from(tracks)
    .where(eq(tracks.album, album))
    .orderBy(desc(tracks.addedAt))
    .all()
    .map(toTrack);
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
