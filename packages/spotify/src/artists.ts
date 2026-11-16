import { SpotifyApiError, type FetchImpl } from './auth';

export interface ArtistGenre {
  id: string;
  name: string;
  genres: string[];
}

export interface FetchArtistBatchOptions {
  /** Injectable for tests — production uses the default timer. */
  sleep?: (ms: number) => Promise<void>;
}

const MAX_429_RETRIES = 3;
const CHUNK = 50;

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

// 50 ids per call — Spotify's hard cap for the artists endpoint. Missing
// entries come back as null; they are dropped, never fabricated.
export async function fetchArtistBatch(
  fetchImpl: FetchImpl,
  accessToken: string,
  ids: readonly string[],
  opts: FetchArtistBatchOptions = {},
): Promise<ArtistGenre[]> {
  const sleep = opts.sleep ?? defaultSleep;
  const slice = ids.slice(0, CHUNK);
  if (slice.length === 0) return [];
  const url = `https://api.spotify.com/v1/artists?ids=${slice.join(',')}`;

  for (let attempt = 0; attempt <= MAX_429_RETRIES; attempt += 1) {
    const res = await fetchImpl(url, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (res.status === 429 && attempt < MAX_429_RETRIES) {
      const header = res.headers.get('retry-after');
      const seconds = header ? Number(header) : 2 ** attempt;
      const delay = Number.isFinite(seconds) ? seconds * 1000 : 1000;
      await sleep(Math.min(delay, 10_000));
      continue;
    }
    if (!res.ok) {
      throw new SpotifyApiError(`GET /artists → ${res.status}`, res.status);
    }
    const body = (await res.json()) as { artists?: Array<Record<string, unknown> | null> };
    const artists = Array.isArray(body?.artists) ? body.artists : [];
    return artists.flatMap((artist) => {
      if (!artist || typeof artist.id !== 'string') return [];
      const genres = Array.isArray(artist.genres)
        ? artist.genres.filter((g): g is string => typeof g === 'string')
        : [];
      return [
        {
          id: artist.id,
          name: typeof artist.name === 'string' ? artist.name : '',
          genres,
        },
      ];
    });
  }

  throw new SpotifyApiError('GET /artists → 429 after retries', 429);
}
