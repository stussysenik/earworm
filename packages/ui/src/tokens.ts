// SLEEVE = paper + teal ink (light) · STAGE = espresso + aqua ink (dark)
// Hexes from the approved attempt-3 comp (docs/mocks/2026-11-15-earworm-riso/mock.html).

export const sleeve = {
  mode: 'sleeve',
  bg: '#F8F4EA',
  panel: '#FFFDF6',
  panel2: '#EFEBDD',
  line: '#E3DECF',
  ink: '#26221B',
  muted: '#57534A',
  faint: '#8A857A',
  accent: '#0078BF',
  onAccent: '#FFFFFF',
  again: '#A63A52',
  hard: '#7A5A10',
  good: '#3E6B4F',
  easy: '#274060',
} as const;

export const stage = {
  mode: 'stage',
  bg: '#1B1916',
  panel: '#23201B',
  panel2: '#2A2721',
  line: '#332F27',
  ink: '#EDE9DD',
  muted: '#A39E90',
  faint: '#6E6960',
  accent: '#5EC8E5',
  onAccent: '#10161A',
  again: '#E77A8B',
  hard: '#D9B256',
  good: '#7FBF97',
  easy: '#7FA8D9',
} as const;

export const palettes = { sleeve, stage } as const;
export type PaletteName = keyof typeof palettes;
export type Palette = (typeof palettes)[PaletteName];

export const radius = { lg: 16, md: 12, sm: 8 } as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 20,
  xl: 24,
  xxl: 32,
} as const;

// Space Mono is the comp's mono voice; Bricolage/Spline are display/UI.
// System fonts stand in until we bundle them — names kept so the app swaps in one place.
export const fontFamily = {
  display: 'System',
  ui: 'System',
  mono: 'Menlo',
} as const;

export const typeScale = {
  display: 30,
  title: 22,
  body: 15,
  small: 13,
  caption: 10,
  mono: 11,
} as const;

export const target = 48;
