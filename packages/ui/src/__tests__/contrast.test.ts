import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../contrast';
import { sleeve, stage } from '../tokens';

// Measured 2026-11-15 (not hand math). Rules these pin down:
// - ink/muted carry body text and MUST clear AA 4.5:1 (ink clears AAA 7:1).
// - accent is a fill with onAccent text in SLEEVE — sleeve accent as small
//   text on paper measures 4.31, below AA-normal; accent text is restricted
//   to large/bold (≥3:1) or accent stays a fill/border/icon color.
// - faint is captions/decor only (3.2–3.3, below AA); never body text.
describe('SLEEVE (light)', () => {
  it('ink on bg and on panel clears AAA', () => {
    expect(contrastRatio(sleeve.ink, sleeve.bg)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(sleeve.ink, sleeve.panel)).toBeGreaterThanOrEqual(7);
  });

  it('muted clears AA for body text', () => {
    expect(contrastRatio(sleeve.muted, sleeve.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(sleeve.muted, sleeve.panel)).toBeGreaterThanOrEqual(4.5);
  });

  it('button pair (onAccent on accent) clears AA-normal', () => {
    expect(contrastRatio(sleeve.onAccent, sleeve.accent)).toBeGreaterThanOrEqual(4.5);
  });

  it('accent on paper clears AA-large (3:1) but not AA-normal', () => {
    const ratio = contrastRatio(sleeve.accent, sleeve.bg);
    expect(ratio).toBeGreaterThanOrEqual(3);
    expect(ratio).toBeLessThan(4.5);
  });

  it('good/again grading hues clear AA on paper', () => {
    expect(contrastRatio(sleeve.good, sleeve.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(sleeve.again, sleeve.bg)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('STAGE (dark)', () => {
  it('ink on bg and on panel clears AAA', () => {
    expect(contrastRatio(stage.ink, stage.bg)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(stage.ink, stage.panel)).toBeGreaterThanOrEqual(7);
  });

  it('muted clears AA for body text', () => {
    expect(contrastRatio(stage.muted, stage.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(stage.muted, stage.panel)).toBeGreaterThanOrEqual(4.5);
  });

  it('button pair (onAccent on accent) clears AA-normal', () => {
    expect(contrastRatio(stage.onAccent, stage.accent)).toBeGreaterThanOrEqual(4.5);
  });

  it('accent on background clears AA-normal', () => {
    expect(contrastRatio(stage.accent, stage.bg)).toBeGreaterThanOrEqual(4.5);
  });

  it('good/again grading hues clear AA on background', () => {
    expect(contrastRatio(stage.good, stage.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(stage.again, stage.bg)).toBeGreaterThanOrEqual(4.5);
  });
});
