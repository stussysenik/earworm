import { normalize } from './match';

export interface LyricResult {
  plain: string | null;
  synced: string | null;
  instrumental: boolean;
}

const LRCLIB = 'https://lrclib.net/api';
const HEADERS = { Accept: 'application/json', 'User-Agent': 'earworm (https://github.com/stussysenik/earworm)' };
const FETCH_TIMEOUT_MS = 8_000;

// A hung fetch must never wedge the reveal screen — abort after 8s; RN's fetch
// honors AbortController on this stack.
async function fetchJson(url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    return await fetch(url, { headers: HEADERS, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// Free, no key. /get with a duration window is strict; fall back to search when it misses.
export async function fetchLyrics(
  title: string,
  artist: string,
  album: string,
  durationMs: number,
): Promise<LyricResult> {
  const cleanTitle = title.replace(/\s*[([].*$/, '').trim();
  const primaryArtist = artist.split(',')[0].trim();
  try {
    const url =
      `${LRCLIB}/get?track_name=${encodeURIComponent(cleanTitle)}` +
      `&artist_name=${encodeURIComponent(primaryArtist)}` +
      `&album_name=${encodeURIComponent(album)}` +
      `&duration=${Math.round(durationMs / 1000)}`;
    const res = await fetchJson(url);
    if (res.ok) return readBody(await res.json());

    const search = await fetchJson(
      `${LRCLIB}/search?q=${encodeURIComponent(`${cleanTitle} ${primaryArtist}`)}`,
    );
    if (search.ok) {
      const candidates = (await search.json()) as Array<{
        trackName?: string;
        artistName?: string;
        plainLyrics?: string | null;
        syncedLyrics?: string | null;
        instrumental?: boolean;
      }>;
      const target = normalize(cleanTitle);
      const artist = normalize(primaryArtist);
      const best = candidates.find(
        (c) => c.plainLyrics && normalize(c.trackName ?? '') === target && normalize(c.artistName ?? '').includes(artist),
      );
      const fallback = candidates.find((c) => c.plainLyrics && normalize(c.trackName ?? '') === target);
      const hit = best ?? fallback;
      if (hit) return readBody(hit);
    }
  } catch {
    // Offline or LRCLIB down — the caller caches nothing and retries later.
  }
  return { plain: null, synced: null, instrumental: false };
}

function readBody(body: unknown): LyricResult {
  const data = body as {
    plainLyrics?: string | null;
    syncedLyrics?: string | null;
    instrumental?: boolean;
  };
  return {
    plain: typeof data.plainLyrics === 'string' ? data.plainLyrics : null,
    synced: typeof data.syncedLyrics === 'string' ? data.syncedLyrics : null,
    instrumental: Boolean(data.instrumental),
  };
}
