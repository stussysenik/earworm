import { getPreview, setPreview } from './db';
import { findPreviewUrl } from './deezer';

export interface AudioResolution {
  source: 'preview' | 'demo';
  previewUrl: string | null;
  previewDurationSec: number;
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
        flagged: false,
      };
    }
  } catch {
    // Network trouble: the demo tone still plays.
  }
  return { source: 'demo', previewUrl: null, previewDurationSec: 0, flagged: false };
}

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
