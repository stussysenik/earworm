import { getAudioMatch, getPreview, setAudioMatch, setPreview } from './db';
import { findPreviewUrl } from './deezer';

export interface AudioResolution {
  source: 'preview' | 'youtube' | 'demo';
  previewUrl: string | null;
  previewDurationSec: number;
  youtubeId: string | null;
  confidence: number;
  flagged: boolean;
}

export const PREVIEW_SECONDS = 30;
const PREVIEW_TTL_MS = 180 * 24 * 60 * 60 * 1000;

// Order of preference: a cached preview, a fresh Deezer preview, then YouTube.
// Deezer previews are plain MP3 URLs, so playback is native audio — the one
// path that cannot be refused by a WebView's autoplay policy.
export async function resolveAudio(
  trackId: string,
  title: string,
  artist: string,
  durationMs = 0,
): Promise<AudioResolution> {
  // Deezer preview links are signed with an `exp` stamp roughly a year out, so
  // a cached row is re-resolved well before it can start returning 403.
  const cachedPreview = getPreview(trackId);
  if (cachedPreview && Date.now() - cachedPreview.resolved_at < PREVIEW_TTL_MS) {
    return {
      source: 'preview',
      previewUrl: cachedPreview.preview_url,
      previewDurationSec: cachedPreview.duration_s || PREVIEW_SECONDS,
      youtubeId: null,
      confidence: 1,
      flagged: cachedPreview.preview_url.length === 0,
    };
  }
  try {
    const match = await findPreviewUrl(title, artist, durationMs);
    if (match) {
      setPreview(trackId, match.previewUrl, PREVIEW_SECONDS);
      return {
        source: 'preview',
        previewUrl: match.previewUrl,
        previewDurationSec: PREVIEW_SECONDS,
        youtubeId: null,
        confidence: 0.9,
        flagged: false,
      };
    }
  } catch {
    // Network trouble falls through to the YouTube path.
  }
  const video = await resolveYouTubeId(trackId, title, artist, durationMs);
  return {
    source: video.youtubeId ? 'youtube' : 'demo',
    previewUrl: null,
    previewDurationSec: 0,
    youtubeId: video.youtubeId,
    confidence: video.confidence,
    flagged: video.flagged,
  };
}

const YOUTUBE_API = 'https://www.googleapis.com/youtube/v3';

interface YouTubeMatch {
  youtubeId: string | null;
  confidence: number;
  flagged: boolean;
}

// Lazy (at review time), cached forever in SQLite, and never throwing into the
// study loop — the caller falls back to demo audio.
export async function resolveYouTubeId(
  trackId: string,
  title: string,
  artist: string,
  durationMs = 0,
): Promise<YouTubeMatch> {
  const cached = getAudioMatch(trackId);
  if (cached) {
    return {
      youtubeId: cached.youtube_id,
      confidence: cached.confidence,
      flagged: cached.flagged === 1,
    };
  }
  const apiKey =
    process.env.EXPO_PUBLIC_GOOGLE_YOUTUBE_DATA_API_KEY ??
    process.env.EXPO_PUBLIC_YOUTUBE_API_KEY;
  if (!apiKey) return { youtubeId: null, confidence: 0, flagged: false };
  try {
    const videoId = await findEmbeddableVideo(apiKey, `${artist} ${title} audio`, durationMs);
    if (!videoId) return { youtubeId: null, confidence: 0, flagged: false };
    setAudioMatch(trackId, videoId, 0.8);
    return { youtubeId: videoId, confidence: 0.8, flagged: false };
  } catch {
    return { youtubeId: null, confidence: 0, flagged: false };
  }
}

// Two calls, in this order: search filtered to embeddable uploads, then the
// durations of the top hits. Picking the duration closest to the Spotify track
// is what separates the song from an 8-hour loop or a live cut.
async function findEmbeddableVideo(
  apiKey: string,
  query: string,
  durationMs: number,
): Promise<string | null> {
  const searchRes = await fetch(
    `${YOUTUBE_API}/search?part=snippet&type=video&videoEmbeddable=true&maxResults=5&q=${encodeURIComponent(query)}&key=${apiKey}`,
  );
  if (!searchRes.ok) return null;
  const searchBody = (await searchRes.json()) as {
    items?: Array<{ id?: { videoId?: string } }>;
  };
  const ids = (searchBody.items ?? [])
    .map((item) => item.id?.videoId)
    .filter((value): value is string => typeof value === 'string');
  if (ids.length === 0) return null;

  const detailRes = await fetch(
    `${YOUTUBE_API}/videos?part=status,contentDetails&id=${ids.join(',')}&key=${apiKey}`,
  );
  if (!detailRes.ok) return ids[0];
  const detailBody = (await detailRes.json()) as {
    items?: Array<{
      id?: string;
      status?: { embeddable?: boolean };
      contentDetails?: { duration?: string };
    }>;
  };
  const usable = (detailBody.items ?? []).filter(
    (item) => item.id && item.status?.embeddable !== false,
  );
  if (usable.length === 0) return null;

  const target = durationMs / 1000;
  if (target <= 0) return usable[0].id ?? null;
  usable.sort(
    (a, b) =>
      Math.abs(parseIsoDuration(a.contentDetails?.duration ?? '') - target) -
      Math.abs(parseIsoDuration(b.contentDetails?.duration ?? '') - target),
  );
  return usable[0].id ?? null;
}

// PT3M19S → 199. Anything unparsable becomes 0 so it sorts last.
export function parseIsoDuration(value: string): number {
  const match = value.match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
  if (!match) return 0;
  return Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0);
}

// Accepts a pasted URL (watch, youtu.be, embed, shorts) or a bare video id, so a
// manual fix never depends on the API key or on auto-match getting it right.
export function parseYouTubeInput(value: string): string | null {
  const text = value.trim();
  if (/^[A-Za-z0-9_-]{11}$/.test(text)) return text;
  const patterns = [
    /[?&]v=([A-Za-z0-9_-]{11})/,
    /youtu\.be\/([A-Za-z0-9_-]{11})/,
    /\/embed\/([A-Za-z0-9_-]{11})/,
    /\/shorts\/([A-Za-z0-9_-]{11})/,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (match) return match[1];
  }
  return null;
}
