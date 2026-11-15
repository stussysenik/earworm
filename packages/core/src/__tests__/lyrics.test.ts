import { describe, expect, it } from 'vitest';
import { formatTimestamp, parseSyncedLyrics, pickPromptLine, plainLines } from '../lyrics';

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

describe('plainLines', () => {
  it('strips blanks and bracketed section headers', () => {
    expect(plainLines('[Verse 1]\nkeep this one\n\n[Chorus]\nkeep this two')).toEqual([
      'keep this one',
      'keep this two',
    ]);
  });
});

describe('pickPromptLine', () => {
  const plain = 'hi\nalways a longer first line here\nand an even longer second line underneath';

  it('is deterministic per seed', () => {
    expect(pickPromptLine(plain, 'track-1:0')).toBe(pickPromptLine(plain, 'track-1:0'));
  });

  it('only returns candidate lines, never the short ones', () => {
    expect(plainLines(plain)).toContain(pickPromptLine(plain, 'x'));
    expect(pickPromptLine(plain, 'x')).not.toBe('hi');
  });

  it('returns null when nothing qualifies', () => {
    expect(pickPromptLine('a\nb\n[Intro]', 'seed')).toBeNull();
  });
});

describe('formatTimestamp', () => {
  it('formats minutes and zero-padded seconds', () => {
    expect(formatTimestamp(75_400)).toBe('1:15');
    expect(formatTimestamp(0)).toBe('0:00');
  });
});
