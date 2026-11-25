// Genre sync + lookup. Genres come from /v1/artists?ids= (50/call), cached
// forever in artist_genres — artist genres change slower than releases.
import { fetchArtistBatch } from '@earworm/spotify';
import { getValidAccessToken } from './auth';
import {
  genreArtistCount,
  listGenreArtists,
  listTrackArtistIds,
  upsertArtistGenres,
} from './db';

let memo: { count: number; map: Map<string, string[]> } | null = null;

// Memo invalidates on table growth — the only write path is syncArtistGenres.
function genreMap(): Map<string, string[]> {
  const count = genreArtistCount();
  if (!memo || memo.count !== count) {
    const map = new Map<string, string[]>();
    for (const row of listGenreArtists()) {
      map.set(row.artistId, row.genres.map((genre) => genre.toLowerCase()));
    }
    memo = { count, map };
  }
  return memo.map;
}

export interface GenreFacet {
  genre: string;
  count: number;
}

// Track counts per genre — a track counts once per normalized genre it carries.
export function genreFacets(limit = 16): GenreFacet[] {
  const map = genreMap();
  const ids = listTrackArtistIds();
  const counts = new Map<string, number>();
  for (const artistIds of ids) {
    const seen = new Set<string>();
    for (const id of artistIds) {
      for (const genre of map.get(id) ?? []) seen.add(genre);
    }
    for (const genre of seen) counts.set(genre, (counts.get(genre) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([genre, count]) => ({ genre, count }));
}

export function trackMatchesGenre(artistIds: string[], genre: string): boolean {
  const needle = genre.toLowerCase();
  const map = genreMap();
  return artistIds.some((id) => (map.get(id) ?? []).includes(needle));
}

export async function syncArtistGenres(
  clientId: string,
  onProgress?: (doneIds: number, totalIds: number) => void,
): Promise<{ artists: number }> {
  const token = await getValidAccessToken(clientId);
  if (!token) throw new Error('Not connected');
  const unique = [...new Set(listTrackArtistIds().flat())];
  let done = 0;
  for (let i = 0; i < unique.length; i += 50) {
    const batch = unique.slice(i, i + 50);
    const rows = await fetchArtistBatch(fetch, token, batch);
    if (rows.length > 0) upsertArtistGenres(rows);
    done += batch.length;
    onProgress?.(done, unique.length);
    if (i + 50 < unique.length) {
      await new Promise((resolve) => setTimeout(resolve, 120));
    }
  }
  // Genres are replaced by artist id, so the row count can stay equal while
  // values change. Drop the memo here instead of trusting the count check.
  memo = null;
  return { artists: unique.length };
}
