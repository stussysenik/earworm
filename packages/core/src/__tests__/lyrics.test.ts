import { describe, expect, it } from 'vitest';
import { formatTimestamp, parseSyncedLyrics, pickSyncedBlock } from '../lyrics';

describe('parseSyncedLyrics', () => {
  it('parses time-tagged lines in order', () => {
    const lines = parseSyncedLyrics('[00:12.34] hello world\n[01:05.00] second line');
    expect(lines).toEqual([
      { timeMs: 12_340, text: 'hello world' },
      { timeMs: 65_000, text: 'second line' },
    ]);
  });

  it('takes the first of repeated time tags and skips metadata tags', () => {
    const lines = parseSyncedLyrics('[ti:Some Song]\n[00:01.00][00:30.00] repeated');
    expect(lines).toEqual([{ timeMs: 1_000, text: 'repeated' }]);
  });

  it('handles .5 and .75 fractional precision', () => {
    expect(parseSyncedLyrics('[00:02.5] a')[0].timeMs).toBe(2_500);
    expect(parseSyncedLyrics('[00:02.75] b')[0].timeMs).toBe(2_750);
  });

  it('drops untimed and empty lines', () => {
    expect(parseSyncedLyrics('plain text only\n[00:01.00] \n')).toEqual([]);
  });
});

describe('pickSyncedBlock', () => {
  const lrc = [
    '[00:01.00] first line',
    '[00:05.00] second line',
    '[00:09.00] third line',
    '[00:13.00] fourth line',
  ].join('\n');

  it('starts at the line being sung at the position', () => {
    expect(pickSyncedBlock(lrc, 6_000, 2)).toBe('second line\nthird line');
  });

  it('keeps the line that started before the position', () => {
    expect(pickSyncedBlock(lrc, 9_500, 1)).toBe('third line');
  });

  it('clamps at the end of the timestamp list', () => {
    expect(pickSyncedBlock(lrc, 60_000, 2)).toBe('fourth line');
  });

  it('returns null when there is no synced timing', () => {
    expect(pickSyncedBlock('plain only', 5_000)).toBeNull();
  });
});

describe('formatTimestamp', () => {
  it('formats minutes and zero-padded seconds', () => {
    expect(formatTimestamp(75_400)).toBe('1:15');
    expect(formatTimestamp(0)).toBe('0:00');
  });
});
