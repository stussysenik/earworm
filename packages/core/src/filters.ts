// Pure deck predicates. The mobile DDL owns the rows; this module owns the
// rules so the same criteria can be tested and reused by every surface.

export interface DeckFilter {
  artist?: string;
  album?: string;
  decade?: number;
  releaseFrom?: number;
  releaseTo?: number;
  genre?: string;
  weak?: boolean;
  playlistId?: string;
}

export type GenreMatch = (artistIds: string[], genre: string) => boolean;

// A genre filter needs a lookup callback. Returning undefined is deliberate:
// matchesDeckFilter then fails closed instead of handing out every card.
export function genrePredicate(
  genre: string | undefined,
  matches: GenreMatch,
): GenreMatch | undefined {
  return genre ? (ids) => matches(ids, genre) : undefined;
}

// Spotify precision is day | month | year — the 4-char prefix works for all three.
export function releaseYear(releaseDate: string | null | undefined): number | null {
  if (!releaseDate) return null;
  const year = Number(releaseDate.slice(0, 4));
  return Number.isFinite(year) && year > 1900 ? year : null;
}

export function matchesDeckFilter(
  row: {
    track_id?: string;
    artist: string;
    album: string;
    release_date: string | null;
    artist_ids: string;
  },
  filter: DeckFilter,
  genreMatch?: GenreMatch,
  playlistMatch?: (trackId: string) => boolean,
): boolean {
  if (filter.playlistId) {
    if (!playlistMatch || row.track_id === undefined || !playlistMatch(row.track_id)) {
      return false;
    }
  }
  if (filter.artist && !row.artist.toLowerCase().includes(filter.artist.trim().toLowerCase())) {
    return false;
  }
  if (filter.album && !row.album.toLowerCase().includes(filter.album.trim().toLowerCase())) {
    return false;
  }
  if (
    filter.decade !== undefined ||
    filter.releaseFrom !== undefined ||
    filter.releaseTo !== undefined
  ) {
    const year = releaseYear(row.release_date);
    if (year === null) return false;
    if (filter.decade !== undefined && (year < filter.decade || year > filter.decade + 9)) {
      return false;
    }
    if (filter.releaseFrom !== undefined && year < filter.releaseFrom) return false;
    if (filter.releaseTo !== undefined && year > filter.releaseTo) return false;
  }
  if (filter.genre) {
    if (!genreMatch) return false;
    let ids: string[];
    try {
      const parsed = JSON.parse(row.artist_ids);
      ids = Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      ids = [];
    }
    return genreMatch(ids, filter.genre);
  }
  return true;
}
