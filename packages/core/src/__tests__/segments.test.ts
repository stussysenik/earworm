import { describe, expect, it } from 'vitest';
import { buildSegments, segmentCount, totalCards } from '../segments';

describe('segmentCount', () => {
  it('one-per-song is always exactly one card', () => {
    expect(segmentCount('one-per-song', 180)).toBe(1);
    expect(segmentCount('one-per-song', 0)).toBe(1);
  });

  it('all-segments splits into non-overlapping 15s slices', () => {
    expect(segmentCount('all-segments', 90)).toBe(6);
    expect(segmentCount('all-segments', 95)).toBe(6);
    expect(segmentCount('all-segments', 14)).toBe(1);
  });
});

describe('buildSegments', () => {
  it('one-per-song snaps to the comp marker offset (~47%)', () => {
    const [song] = buildSegments('t1', 200, 'one-per-song');
    expect(song.startFraction).toBeCloseTo(0.47);
  });

  it('all-segments starts each slice at its fraction', () => {
    const segments = buildSegments('t1', 60, 'all-segments');
    expect(segments.map((s) => s.segmentIndex)).toEqual([0, 1, 2, 3]);
    expect(segments[1].startFraction).toBeCloseTo(0.25);
  });
});

describe('totalCards', () => {
  it('sums across the library', () => {
    const tracks = [{ durationSeconds: 90 }, { durationSeconds: 30 }];
    expect(totalCards(tracks, 'one-per-song')).toBe(2);
    expect(totalCards(tracks, 'all-segments')).toBe(8);
  });
});
