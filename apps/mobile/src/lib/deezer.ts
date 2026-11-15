export interface PreviewMatch {
  previewUrl: string;
  durationSec: number;
  deezerId: number;
  title: string;
  artist: string;
}

const DEEZER_SEARCH = 'https://api.deezer.com/search';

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
    score: scoreCandidate(item.artist?.name ?? '', item.duration ?? 0, primaryArtist, target),
  }));
  scored.sort((a, b) => b.score - a.score);
  const best = scored[0];
  // An artist mismatch is a wrong song, not a weak match — better to fall back
  // to the YouTube path than to teach the wrong audio.
  if (best.score < 5) return null;

  return {
    previewUrl: best.item.preview,
    durationSec: best.item.duration ?? 0,
    deezerId: best.item.id ?? 0,
    title: best.item.title ?? title,
    artist: best.item.artist?.name ?? artist,
  };
}

function scoreCandidate(
  candidateArtist: string,
  candidateDuration: number,
  wantedArtist: string,
  wantedDuration: number,
): number {
  let score = 0;
  const a = normalize(candidateArtist);
  const b = normalize(wantedArtist);
  if (a && b && (a === b || b.includes(a) || a.includes(b))) score += 5;
  if (wantedDuration > 0 && candidateDuration > 0) {
    const diff = Math.abs(candidateDuration - wantedDuration);
    if (diff <= 5) score += 3;
    else if (diff <= 15) score += 2;
    else if (diff <= 30) score += 1;
  }
  return score;
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}
