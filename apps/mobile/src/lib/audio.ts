import { getAudioMatch, setAudioMatch } from './db';

export interface AudioResolution {
  youtubeId: string | null;
  confidence: number;
  flagged: boolean;
  source: 'youtube' | 'demo';
}

const YOUTUBE_SEARCH = 'https://www.googleapis.com/youtube/v3/search';

// Resolution is lazy (at review time), cached forever in SQLite, and never
// throws into the study loop — the caller falls back to demo audio (design.md §M4).
export async function resolveYouTubeId(
  trackId: string,
  title: string,
  artist: string,
): Promise<AudioResolution> {
  const cached = getAudioMatch(trackId);
  if (cached) {
    return {
      youtubeId: cached.youtube_id,
      confidence: cached.confidence,
      flagged: cached.flagged === 1,
      source: 'youtube',
    };
  }
  const apiKey = process.env.EXPO_PUBLIC_YOUTUBE_API_KEY;
  if (!apiKey) return { youtubeId: null, confidence: 0, flagged: false, source: 'demo' };
  try {
    const query = encodeURIComponent(`${artist} ${title} audio`);
    const res = await fetch(
      `${YOUTUBE_SEARCH}?part=snippet&type=video&maxResults=1&q=${query}&key=${apiKey}`,
    );
    if (!res.ok) return { youtubeId: null, confidence: 0, flagged: false, source: 'demo' };
    const body = (await res.json()) as {
      items?: Array<{ id?: { videoId?: string } }>;
    };
    const videoId = body.items?.[0]?.id?.videoId ?? null;
    if (!videoId) return { youtubeId: null, confidence: 0, flagged: false, source: 'demo' };
    setAudioMatch(trackId, videoId, 0.8);
    return { youtubeId: videoId, confidence: 0.8, flagged: false, source: 'youtube' };
  } catch {
    return { youtubeId: null, confidence: 0, flagged: false, source: 'demo' };
  }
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
