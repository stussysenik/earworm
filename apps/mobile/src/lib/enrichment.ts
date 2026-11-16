import {
  getEnrichment,
  setEnrichmentMiss,
  setGenius,
  setLyrics,
  type EnrichmentRow,
} from './db';
import { fetchGeniusFacts } from './genius';
import { fetchLyrics } from './lyrics';

// Lyrics/Genius facts are cached forever when present; a miss is retried after
// a week / a month because the community corpus grows over time.
const LYRICS_MISS_RETRY_MS = 7 * 24 * 60 * 60 * 1000;
const GENIUS_MISS_RETRY_MS = 30 * 24 * 60 * 60 * 1000;
const GENIUS_FRESH_MS = 180 * 24 * 60 * 60 * 1000;

export async function ensureEnrichment(track: {
  trackId: string;
  title: string;
  artist: string;
  album: string;
  durationMs: number;
}): Promise<EnrichmentRow | null> {
  let row = getEnrichment(track.trackId);
  const now = Date.now();

  // A plain-only cache is not finished: LRCLIB may gain timed lines, so retry
  // it on the same weekly cadence as a miss. The prompt itself stays synced-only.
  const needsLyrics =
    !row?.lyrics_at ||
    row.lyrics_source === 'error' ||
    ((row.lyrics_source === 'miss' || row.lyrics_synced === null) &&
      now - row.lyrics_at > LYRICS_MISS_RETRY_MS);
  const needsGenius =
    !row?.genius_at ||
    (row.genius_id === null && now - row.genius_at > GENIUS_MISS_RETRY_MS) ||
    (row.genius_id !== null && now - row.genius_at > GENIUS_FRESH_MS);

  // One source failing must not sink the other: each fetch is contained, and
  // an exception becomes an explicit 'error' row — the UI can say so instead
  // of hanging on "Looking up lyrics…" forever.
  if (needsLyrics) {
    try {
      const lyric = await fetchLyrics(track.title, track.artist, track.album, track.durationMs);
      if (lyric.plain || lyric.synced || lyric.instrumental) {
        setLyrics(
          track.trackId,
          lyric.plain,
          lyric.synced,
          lyric.synced ? 'lrclib' : 'lrclib-plain',
          lyric.instrumental,
        );
      } else {
        setLyrics(track.trackId, null, null, 'miss', false);
      }
    } catch {
      setLyrics(track.trackId, null, null, 'error', false);
    }
    row = getEnrichment(track.trackId);
  }

  if (needsGenius) {
    try {
      const facts = await fetchGeniusFacts(track.title, track.artist);
      if (facts) {
        setGenius(track.trackId, {
          geniusId: facts.geniusId,
          geniusImage: facts.image,
          releaseDate: facts.releaseDate,
          writers: facts.writers,
          producers: facts.producers,
          description: facts.description,
        });
      } else {
        setEnrichmentMiss(track.trackId, 'genius');
      }
    } catch {
      setEnrichmentMiss(track.trackId, 'genius');
    }
    row = getEnrichment(track.trackId);
  }

  return row;
}
