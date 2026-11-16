import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../contrast';
import { sleeve, stage } from '../tokens';

// Re-pinned 2026-11-16 for the constrained-todo neutrals. Body text clears AA,
// quiet captions clear 3:1, and the single accent clears AA as text in both
// appearances. These are machine-checked so a token edit cannot silently lie.
describe('SLEEVE (light)', () => {
  it('text on canvas and on surface clears AAA', () => {
    expect(contrastRatio(sleeve.text, sleeve.canvas)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(sleeve.text, sleeve.surface)).toBeGreaterThanOrEqual(7);
  });

  it('muted clears AA for body text', () => {
    expect(contrastRatio(sleeve.textMuted, sleeve.canvas)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(sleeve.textMuted, sleeve.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it('subtle clears 3:1 for captions', () => {
    expect(contrastRatio(sleeve.textSubtle, sleeve.canvas)).toBeGreaterThanOrEqual(3);
  });

  it('button pair (onAccent on accent) clears AA-normal', () => {
    expect(contrastRatio(sleeve.onAccent, sleeve.accent)).toBeGreaterThanOrEqual(4.5);
  });

  it('accent on paper clears AA-normal as text', () => {
    expect(contrastRatio(sleeve.accent, sleeve.canvas)).toBeGreaterThanOrEqual(4.5);
  });

  it('inverse pair clears AA-normal', () => {
    expect(contrastRatio(sleeve.onInverse, sleeve.inverse)).toBeGreaterThanOrEqual(4.5);
  });

  it('grading hues clear AA on paper', () => {
    expect(contrastRatio(sleeve.good, sleeve.canvas)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(sleeve.again, sleeve.canvas)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('STAGE (dark)', () => {
  it('text on canvas and on surface clears AAA', () => {
    expect(contrastRatio(stage.text, stage.canvas)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(stage.text, stage.surface)).toBeGreaterThanOrEqual(7);
  });

  it('muted clears AA for body text', () => {
    expect(contrastRatio(stage.textMuted, stage.canvas)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(stage.textMuted, stage.surface)).toBeGreaterThanOrEqual(4.5);
  });

  it('subtle clears 3:1 for captions', () => {
    expect(contrastRatio(stage.textSubtle, stage.canvas)).toBeGreaterThanOrEqual(3);
  });

  it('button pair (onAccent on accent) clears AA-normal', () => {
    expect(contrastRatio(stage.onAccent, stage.accent)).toBeGreaterThanOrEqual(4.5);
  });

  it('accent on true black clears AA-normal', () => {
    expect(contrastRatio(stage.accent, stage.canvas)).toBeGreaterThanOrEqual(4.5);
  });

  it('inverse pair clears AA-normal', () => {
    expect(contrastRatio(stage.onInverse, stage.inverse)).toBeGreaterThanOrEqual(4.5);
  });

  it('grading hues clear AA on black', () => {
    expect(contrastRatio(stage.good, stage.canvas)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(stage.again, stage.canvas)).toBeGreaterThanOrEqual(4.5);
  });
});
