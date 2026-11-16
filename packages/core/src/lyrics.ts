// Pure lyric helpers — no ts-fsrs, no RN. Tested in __tests__/lyrics.test.ts.
// LRC (synced) and plain text are both produced by LRCLIB; the app renders them.

export interface LyricLine {
  timeMs: number;
  text: string;
}

const LRC_TAG = /^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/;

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

// The bar being sung at `positionMs` in the full song. The lyric prompt is
// synced-only: a static plain-text block cannot line up with the audio. The
// caller supplies the preview offset so this stays a pure timing function.
export function pickSyncedBlock(
  lrc: string,
  positionMs: number,
  lineCount = 2,
): string | null {
  const lines = parseSyncedLyrics(lrc);
  if (lines.length === 0) return null;
  let first = 0;
  for (let index = 0; index < lines.length; index += 1) {
    if (lines[index].timeMs <= positionMs) first = index;
    else break;
  }
  const size = Math.max(1, Math.min(Math.floor(lineCount), lines.length - first));
  return lines
    .slice(first, first + size)
    .map((line) => line.text)
    .join('\n');
}

export function formatTimestamp(timeMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(timeMs / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  return `${minutes}:${String(totalSeconds % 60).padStart(2, '0')}`;
}
