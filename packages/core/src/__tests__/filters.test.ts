import { describe, expect, it } from 'vitest';
import {
  genrePredicate,
  matchesDeckFilter,
  parseNumericChoice,
  releaseYear,
  SESSION_LIMIT,
} from '../index';

const row = {
  artist: 'Björk',
  album: 'Homogenic',
  release_date: '1997-09-22',
  artist_ids: '["a1"]',
};

describe('deck filters', () => {
  it('rejects a genre deck when no genre matcher reaches the predicate', () => {
    expect(matchesDeckFilter(row, { genre: 'electronic' })).toBe(false);
  });

  it('accepts a genre deck when the predicate is supplied', () => {
    const match = genrePredicate('electronic', (ids, genre) =>
      ids.includes('a1') && genre.toLowerCase() === 'electronic',
    );
    expect(matchesDeckFilter(row, { genre: 'electronic' }, match)).toBe(true);
  });

  it('matches decade, album and release range together', () => {
    const filter = { decade: 1990, album: 'Homogenic', releaseFrom: 1990, releaseTo: 1999 };
    expect(matchesDeckFilter(row, filter)).toBe(true);
    expect(matchesDeckFilter(row, { ...filter, releaseFrom: 2000 })).toBe(false);
  });

  it('derives the release year from Spotify precision strings', () => {
    expect(releaseYear('1997')).toBe(1997);
    expect(releaseYear('1997-09')).toBe(1997);
    expect(releaseYear(null)).toBeNull();
  });
});

describe('session rules', () => {
  it('reads numbers out of labelled segment choices', () => {
    expect(parseNumericChoice('10s')).toBe(10);
    expect(parseNumericChoice('2 lines')).toBe(2);
    expect(parseNumericChoice('song id')).toBeNull();
  });

  it('keeps one advertised session limit', () => {
    expect(SESSION_LIMIT).toBe(5000);
  });
});
