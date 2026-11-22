import { defaultConfig } from '@tamagui/config/v6';
import { createTamagui } from 'tamagui';
import { palettes, RADII, SPACING_STEPS } from './src/tokens';

// Our roles are added to the default token sets rather than replacing them,
// so Tamagui's built-in themes keep resolving while our names stay available.
export const earwormTokens = {
  color: Object.fromEntries(Object.entries(palettes.sleeve).filter(([role]) => role !== 'mode')),
  space: Object.fromEntries(SPACING_STEPS.map((value) => [String(value), value])),
  size: Object.fromEntries(SPACING_STEPS.map((value) => [String(value), value])),
  radius: Object.fromEntries(
    Object.entries(RADII).map(([role, value]) => [role === 'none' ? 'zero' : role, value]),
  ),
};

const appConfig = createTamagui({
  ...defaultConfig,
  tokens: {
    ...defaultConfig.tokens,
    color: { ...defaultConfig.tokens.color, ...earwormTokens.color },
    space: { ...defaultConfig.tokens.space, ...earwormTokens.space },
    size: { ...defaultConfig.tokens.size, ...earwormTokens.size },
    radius: { ...defaultConfig.tokens.radius, ...earwormTokens.radius },
  },
});

export type AppConfig = typeof appConfig;

declare module 'tamagui' {
  interface TamaguiCustomConfig extends AppConfig {}
}

export default appConfig;
