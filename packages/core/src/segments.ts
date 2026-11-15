export const SNIPPET_SECONDS = 15;

export type SegmentStrategy = 'one-per-song' | 'all-segments';

export interface Segment {
  trackId: string;
  segmentIndex: number;
  /** Fraction of the track where the snippet starts (0–1, exclusive of end). */
  startFraction: number;
  durationSeconds: number;
}

// 'all-segments' slices are non-overlapping; FSRS history stays per song —
// strategy changes pacing, never scheduling identity (design.md §M7).
export function segmentCount(strategy: SegmentStrategy, durationSeconds: number): number {
  if (strategy === 'one-per-song') return 1;
  if (!Number.isFinite(durationSeconds) || durationSeconds <= 0) return 1;
  return Math.max(1, Math.floor(durationSeconds / SNIPPET_SECONDS));
}

export function buildSegments(
  trackId: string,
  durationSeconds: number,
  strategy: SegmentStrategy,
): Segment[] {
  const count = segmentCount(strategy, durationSeconds);
  if (strategy === 'one-per-song') {
    return [{ trackId, segmentIndex: 0, startFraction: 0.47, durationSeconds: SNIPPET_SECONDS }];
  }
  const segment: Segment = { trackId, segmentIndex: 0, startFraction: 0, durationSeconds: SNIPPET_SECONDS };
  return Array.from({ length: count }, (_, i) => ({
    ...segment,
    segmentIndex: i,
    startFraction: (i * SNIPPET_SECONDS) / Math.max(durationSeconds, SNIPPET_SECONDS),
  }));
}

export function totalCards(
  tracks: ReadonlyArray<{ durationSeconds: number }>,
  strategy: SegmentStrategy,
): number {
  return tracks.reduce((sum, t) => sum + segmentCount(strategy, t.durationSeconds), 0);
}
