import { SpotifyApiError, type FetchImpl } from './auth';

export interface SavedTrack {
  trackId: string;
  title: string;
  artist: string;
  artistIds: string[];
  album: string;
  albumType: string | null;
  releaseDate: string | null;
  releaseDatePrecision: string | null;
  trackNumber: number | null;
  discNumber: number | null;
  artworkUrl: string | null;
  durationMs: number;
  addedAt: string;
  previewUrl: string | null;
  spotifyUrl: string | null;
  isrc: string | null;
}

export interface FetchSavedTracksOptions {
  /** Injectable for tests — production uses the default timer. */
  sleep?: (ms: number) => Promise<void>;
}

export interface RawPaging {
  items: unknown[];
  next: string | null;
}

const MAX_429_RETRIES = 3;

const defaultSleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

// One sync walks every saved track at 50/page (~25 calls for 1,200 tracks),
// so 429s are expected, not exceptional — Retry-After wins when present,
// otherwise exponential backoff. Never poll, never prefetch.
export async function fetchSavedTracks(
  fetchImpl: FetchImpl,
  accessToken: string,
  opts: FetchSavedTracksOptions = {},
): Promise<SavedTrack[]> {
  const sleep = opts.sleep ?? defaultSleep;
  const out: SavedTrack[] = [];
  let url: string | null = 'https://api.spotify.com/v1/me/tracks?limit=50';

  while (url) {
    const page = await fetchJsonWith429Backoff(fetchImpl, url, accessToken, sleep);
    for (const item of page.items) {
      const track = normalizeSavedTrack(item);
      if (track) out.push(track);
    }
    url = page.next;
  }
  return out;
}

// Sync re-fetches every saved track, so a locally known spotify id missing
// from the fetched set has left the library. Callers pass ONLY spotify-sourced
// ids — demo rows are exempt by construction. Stale rows are marked, never deleted.
export function computeStaleTrackIds(
  knownSpotifyIds: readonly string[],
  fetchedIds: readonly string[],
): string[] {
  const fetched = new Set(fetchedIds);
  return knownSpotifyIds.filter((id) => !fetched.has(id));
}

export async function fetchJsonWith429Backoff(
  fetchImpl: FetchImpl,
  url: string,
  accessToken: string,
  sleep: (ms: number) => Promise<void> = defaultSleep,
): Promise<RawPaging> {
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
      throw new SpotifyApiError(`GET ${url} → ${res.status}`, res.status);
    }
    return (await res.json()) as RawPaging;
  }
  throw new SpotifyApiError(`GET ${url} → 429 after ${MAX_429_RETRIES} retries`, 429);
}

export function normalizeSavedTrack(item: unknown): SavedTrack | null {
  const wrapped = item as { added_at?: unknown; track?: Record<string, unknown> } | null;
  const track = wrapped?.track;
  if (!track || typeof track.id !== 'string') return null;
  const artists = Array.isArray(track.artists) ? track.artists : [];
  const artistNames = artists
    .map((a) => (a as { name?: unknown }).name)
    .filter((n): n is string => typeof n === 'string');
  const artistIds = artists
    .map((a) => (a as { id?: unknown }).id)
    .filter((id): id is string => typeof id === 'string');
  const album = (track.album ?? {}) as {
    name?: unknown;
    release_date?: unknown;
    release_date_precision?: unknown;
    album_type?: unknown;
    images?: Array<{ url?: unknown }>;
  };
  const externalIds = (track.external_ids ?? {}) as { isrc?: unknown };
  const externalUrls = (track.external_urls ?? {}) as { spotify?: unknown };
  const images = Array.isArray(album.images) ? album.images : [];
  const artwork = images.find((img) => typeof img.url === 'string');
  const asInt = (value: unknown): number | null =>
    typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : null;
  const asStr = (value: unknown): string | null =>
    typeof value === 'string' && value.trim() ? value : null;
  return {
    trackId: track.id,
    title: typeof track.name === 'string' ? track.name : 'Unknown title',
    artist: artistNames.join(', ') || 'Unknown artist',
    artistIds,
    album: typeof album.name === 'string' ? album.name : '',
    albumType: asStr(album.album_type),
    releaseDate: asStr(album.release_date),
    releaseDatePrecision: asStr(album.release_date_precision),
    trackNumber: asInt(track.track_number),
    discNumber: asInt(track.disc_number),
    artworkUrl: typeof artwork?.url === 'string' ? artwork.url : null,
    durationMs: Number(track.duration_ms ?? 0) || 0,
    addedAt: typeof wrapped?.added_at === 'string' ? wrapped.added_at : '',
    previewUrl: asStr(track.preview_url),
    spotifyUrl: asStr(externalUrls.spotify),
    isrc: asStr(externalIds.isrc),
  };
}
