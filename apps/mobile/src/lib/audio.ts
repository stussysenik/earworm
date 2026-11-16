import { getAudioIdentity, getPreview, setPreview } from './db';
import { findPreviewByIsrc, findPreviewUrl } from './deezer';

export interface AudioResolution {
  source: 'preview' | 'demo' | 'unavailable';
  previewUrl: string | null;
  previewDurationSec: number;
  flagged: boolean;
  openUrl: string | null;
}

export const PREVIEW_SECONDS = 30;
// Deezer links are signed for ~15 minutes, not 60 days. A cached URL past
// that window is unplayable; a failed playback invalidates it immediately.
const PREVIEW_TTL_MS = 10 * 60 * 1000;

// A generated tone is a fixture for fictional demo tracks only. A real song
// gets the recording or an explicit unavailable state — never a stand-in that
// pretends the song played.
function cachedPreview(trackId: string): AudioResolution | null {
  const row = getPreview(trackId);
  if (!row || row.preview_url.length === 0) return null;
  if (Date.now() - row.resolved_at >= PREVIEW_TTL_MS) return null;
  return {
    source: 'preview',
    previewUrl: row.preview_url,
    previewDurationSec: row.duration_s || PREVIEW_SECONDS,
    flagged: false,
    openUrl: null,
  };
}

function foundPreview(trackId: string, url: string, provider: string): AudioResolution {
  setPreview(trackId, url, PREVIEW_SECONDS, provider);
  return {
    source: 'preview',
    previewUrl: url,
    previewDurationSec: PREVIEW_SECONDS,
    flagged: false,
    openUrl: null,
  };
}

// Order of preference: a cached preview, Spotify's own excerpt, an exact ISRC
// match on Deezer, then a fuzzy text match. Only the fictional demo library
// ends in a generated tone; a real song with no match reports unavailable.
export async function resolveAudio(
  trackId: string,
  title: string,
  artist: string,
  durationMs = 0,
): Promise<AudioResolution> {
  const identity = getAudioIdentity(trackId);
  const isDemo = identity?.source === 'demo';
  const openUrl = identity?.spotifyUrl ?? null;
  const unavailable = (): AudioResolution => ({
    source: 'unavailable',
    previewUrl: null,
    previewDurationSec: 0,
    flagged: false,
    openUrl,
  });
  const demo = (flagged = false): AudioResolution => ({
    source: 'demo',
    previewUrl: null,
    previewDurationSec: 0,
    flagged,
    openUrl: null,
  });

  const cached = cachedPreview(trackId);
  if (cached) return cached;
  if (getPreview(trackId)?.flagged === 1) return isDemo ? demo(true) : unavailable();

  if (!isDemo && identity?.spotifyPreviewUrl) {
    return foundPreview(trackId, identity.spotifyPreviewUrl, 'spotify');
  }
  if (!isDemo && identity?.isrc) {
    try {
      const match = await findPreviewByIsrc(identity.isrc);
      if (match) return foundPreview(trackId, match.previewUrl, 'deezer-isrc');
    } catch {
      // A failed exact lookup still gets the text fallback below.
    }
  }
  try {
    const match = await findPreviewUrl(title, artist, durationMs);
    if (match) return foundPreview(trackId, match.previewUrl, 'deezer');
  } catch {
    // Network trouble: a demo card keeps its tone, a real card reports no audio.
  }
  return isDemo ? demo() : unavailable();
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
