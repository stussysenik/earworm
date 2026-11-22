import { describe, expect, it } from 'vitest';
import { unoTheme } from '../uno-theme';
import { palettes } from '../tokens';

const roles = Object.keys(unoTheme.light);

describe('UnoCSS theme parity', () => {
  it('uses every token role in both appearances', () => {
    expect(roles).toEqual(Object.keys(unoTheme.dark));
    for (const [appearance, palette] of [
      ['light', palettes.sleeve],
      ['dark', palettes.stage],
    ] as const) {
      expect(roles.sort()).toEqual(
        Object.keys(palette)
          .filter((key) => key !== 'mode')
          .sort(),
      );
      for (const role of roles) {
        expect(unoTheme[appearance][role], `${appearance}.${role}`).toBe(
          palette[role as keyof typeof palette],
        );
      }
    }
  });
});
