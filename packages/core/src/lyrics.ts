// Pure lyric helpers — no ts-fsrs, no RN. Tested in __tests__/lyrics.test.ts.
// LRC (synced) and plain text are both produced by LRCLIB; the app renders them.

export interface LyricLine {
  timeMs: number;
  text: string;
}

const LRC_TAG = /^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/;
const SECTION_HEADER = /^\[.*\]$/;

// Lines may carry several time tags (`[00:12.00][00:30.00]text`) — first tag wins.
export function parseSyncedLyrics(lrc: string): LyricLine[] {
  const out: LyricLine[] = [];
  for (const raw of lrc.split('\n')) {
    if (!raw.trim()) continue;
    let timeMs: number | null = null;
    let text = raw.trim();
    let match = text.match(LRC_TAG);
    while (match) {
      if (timeMs === null) {
        const frac = match[3] ? Number(match[3].padEnd(3, '0')) : 0;
        timeMs = Number(match[1]) * 60_000 + Number(match[2]) * 1_000 + frac;
      }
      text = text.slice(match[0].length).trimStart();
      match = text.match(LRC_TAG);
    }
    if (timeMs === null) continue; // metadata tags like [ti:Title]
    if (text) out.push({ timeMs, text });
  }
  return out;
}

// Plain-text lines minus empties and bracketed section headers like [Verse 1].
export function plainLines(plain: string): string[] {
  return plain
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !SECTION_HEADER.test(line));
}

// One deterministic line for the lyrics-prompt flashcard.
export function pickPromptLine(plain: string, seed: string): string | null {
  const candidates = plainLines(plain).filter((line) => line.length >= 12);
  if (candidates.length === 0) return null;
  return candidates[fnv(seed) % candidates.length];
}

// Mirror of apps/mobile/src/lib/hash.ts (FNV-1a) — duplicated on purpose:
// core must stay RN-free for Node-run tests.
function fnv(input: string): number {
  let hash = 2166136261;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

export function formatTimestamp(timeMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(timeMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  return `${minutes}:${String(totalSeconds % 60).padStart(2, '0')}`;
}
