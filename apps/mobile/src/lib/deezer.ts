import { normalize } from './match';

export interface PreviewMatch {
  previewUrl: string;
  durationSec: number;
  deezerId: number;
  title: string;
  artist: string;
}

const DEEZER_SEARCH = 'https://api.deezer.com/search';
const DEEZER_TRACK = 'https://api.deezer.com/track';

// An ISRC identifies one recording across services. This is the only lookup
// that can answer "is this the same song?" without guessing from a title.
export async function findPreviewByIsrc(isrc: string): Promise<PreviewMatch | null> {
  const res = await fetch(`${DEEZER_TRACK}/isrc:${encodeURIComponent(isrc)}`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) return null;
  const item = (await res.json()) as {
    id?: number;
    title?: string;
    duration?: number;
    preview?: string;
    artist?: { name?: string };
    error?: unknown;
  };
  if (item.error || typeof item.preview !== 'string' || !item.preview) return null;
  return {
    previewUrl: item.preview,
    durationSec: item.duration ?? 0,
    deezerId: item.id ?? 0,
    title: item.title ?? '',
    artist: item.artist?.name ?? '',
  };
}

// Deezer's Simple API needs no token and returns a 30s MP3 preview that plays
// natively — no WebView, no autoplay policy, no silent refusal. That makes it
// the reliable audio path; YouTube stays for the full song and the video.
export async function findPreviewUrl(
  title: string,
  artist: string,
  durationMs: number,
): Promise<PreviewMatch | null> {
  const primaryArtist = artist.split(',')[0].trim();
  const cleanTitle = title.replace(/\s*[([].*$/, '').trim();
  const queries = [
    `${primaryArtist} ${cleanTitle}`.trim(),
    `${cleanTitle} ${primaryArtist}`.trim(),
    cleanTitle,
  ].filter((value, index, all) => value.length > 0 && all.indexOf(value) === index);

  let body: {
    data?: Array<{
      id?: number;
      title?: string;
      duration?: number;
      preview?: string;
      artist?: { name?: string };
    }>;
    error?: unknown;
  } = {};
  for (const query of queries) {
    const res = await fetch(`${DEEZER_SEARCH}?q=${encodeURIComponent(query)}&limit=10`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) continue;
    const parsed = (await res.json()) as typeof body;
    if (parsed.error) continue;
    if ((parsed.data ?? []).some((item) => item.preview)) {
      body = parsed;
      break;
    }
  }
  const candidates = (body.data ?? []).filter(
    (item): item is { id?: number; title?: string; duration?: number; preview: string; artist?: { name?: string } } =>
      typeof item.preview === 'string' && item.preview.length > 0,
  );
  if (candidates.length === 0) return null;

  const target = durationMs / 1000;
  const scored = candidates.map((item) => ({
    item,
    score: scoreCandidate(
      item.title ?? '',
      item.artist?.name ?? '',
      item.duration ?? 0,
      title,
      primaryArtist,
      target,
    ),
  }));
  scored.sort((a, b) => b.score - a.score);
  const best = scored[0];
  // Both gates are hard: wrong artist or a title that does not overlap means a
  // different recording, and the demo tone is honest where the audio is not.
  const passesArtist = artistMatches(best.item.artist?.name ?? '', primaryArtist);
  const passesTitle = titleOverlap(best.item.title ?? '', title) >= 0.5;
  if (!passesArtist || !passesTitle) return null;

  return {
    previewUrl: best.item.preview,
    durationSec: best.item.duration ?? 0,
    deezerId: best.item.id ?? 0,
    title: best.item.title ?? title,
    artist: best.item.artist?.name ?? artist,
  };
}

function titleTokens(title: string): Set<string> {
  const stop = new Set(['with', 'feat', 'featuring', 'ft', 'the', 'and']);
  return new Set(
    title
      .toLowerCase()
      // Drop "(feat. …)" and "[…]" suffixes and featured-artist clauses.
      .replace(/\s*[([].*$/, ' ')
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((token) => token.length > 0 && !stop.has(token)),
  );
}

// Fraction of the larger title's tokens the two songs share. 0.5 means most of
// what one song is called, the other is also called — "Vampire Hour" scores 0.
function titleOverlap(candidateTitle: string, wantedTitle: string): number {
  const a = titleTokens(candidateTitle);
  const b = titleTokens(wantedTitle);
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const token of a) if (b.has(token)) shared += 1;
  return shared / Math.max(a.size, b.size);
}

function artistMatches(candidateArtist: string, wantedArtist: string): boolean {
  const a = normalize(candidateArtist);
  const b = normalize(wantedArtist);
  return a.length > 0 && b.length > 0 && (a === b || b.includes(a) || a.includes(b));
}

// A preview is kept only when the artist is the same recording's artist and the
// titles share real tokens. Same artist + wrong song ("Vampire Hour" vs "CAP")
// is a rejection, not a weak hit — a demo tone beats wrong audio.
function scoreCandidate(
  candidateTitle: string,
  candidateArtist: string,
  candidateDuration: number,
  wantedTitle: string,
  wantedArtist: string,
  wantedDuration: number,
): number {
  let score = 0;
  if (artistMatches(candidateArtist, wantedArtist)) score += 4;

  const overlap = titleOverlap(candidateTitle, wantedTitle);
  if (overlap >= 0.99) score += 6;
  else if (overlap >= 0.6) score += 3;
  else if (overlap >= 0.3) score += 1;

  if (wantedDuration > 0 && candidateDuration > 0) {
    const diff = Math.abs(candidateDuration - wantedDuration);
    if (diff <= 5) score += 2;
    else if (diff <= 15) score += 1;
    else if (diff > 30) score -= 2;
  }
  return score;
}

