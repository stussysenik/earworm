// One visual source of truth: stussysenik/constrained-todo, read 2026-11-16.
// Why here: the old warm paper/zine palette drifted from the approved mock.
// Export names are kept so every screen swaps at once; only values change.

/** 12 neutral steps per appearance. Light anchors on paper, dark on true black. */
export const NEUTRALS = {
  light: [
    '#fcfcfc', '#f8f8f8', '#f1f1f1', '#e9e9e9', '#e1e1e1', '#d9d9d9',
    '#cecece', '#bbbbbb', '#8d8d8d', '#838383', '#646464', '#1c1c1c',
  ],
  dark: [
    '#000000', '#0a0a0a', '#111111', '#171717', '#1f1f1f', '#272727',
    '#363636', '#4d4d4d', '#6a6a6a', '#8f8f8f', '#b4b4b4', '#f2f2f2',
  ],
} as const;

/** 4pt grid with a 2pt half-step. Raw padding outside this file is drift. */
export const SPACING_STEPS = [0, 2, 4, 8, 12, 16, 24, 32, 48, 64, 96] as const;

export const RADII = {
  none: 0, xs: 2, sm: 4, md: 8, lg: 12, xl: 20, full: 999,
} as const;

export const TYPE = {
  micro: { fontSize: 11, lineHeight: 14, letterSpacing: 0.7, weight: '500' },
  caption: { fontSize: 12, lineHeight: 16, letterSpacing: 0.2, weight: '400' },
  label: { fontSize: 13, lineHeight: 18, letterSpacing: 0.1, weight: '500' },
  body: { fontSize: 15, lineHeight: 21, letterSpacing: 0, weight: '400' },
  title: { fontSize: 17, lineHeight: 24, letterSpacing: -0.2, weight: '500' },
  heading: { fontSize: 22, lineHeight: 28, letterSpacing: -0.4, weight: '500' },
  statement: { fontSize: 26, lineHeight: 32, letterSpacing: -0.6, weight: '400' },
  numeral: { fontSize: 56, lineHeight: 60, letterSpacing: -2.8, weight: '500' },
  glyph: { fontSize: 64, lineHeight: 70, letterSpacing: -3.2, weight: '300' },
} as const;

export const MOTION = {
  duration: { instant: 0, fast: 120, base: 200, slow: 320, deliberate: 520 },
} as const;

export const LAYOUT = {
  contentMaxWidth: 560,
  gutter: 24,
  rowHeight: 60,
  controlHeight: 44,
  hairline: 1,
  focusRing: 2,
} as const;

// SLEEVE = light paper · STAGE = true black. Names survive from the old system
// so the theme override and Settings do not need a migration.
export const sleeve = {
  mode: 'sleeve',
  bg: '#fcfcfc', canvas: '#fcfcfc',
  panel: '#f8f8f8', surface: '#f8f8f8',
  panel2: '#f1f1f1', surface2: '#f1f1f1',
  line: '#e1e1e1', border: '#e1e1e1', borderStrong: '#bbbbbb',
  ink: '#1c1c1c', text: '#1c1c1c',
  muted: '#4a4a4a', textMuted: '#4a4a4a',
  faint: '#6b6b6b', textSubtle: '#6b6b6b',
  inverse: '#1c1c1c', onInverse: '#fcfcfc',
  accent: '#0078bf', onAccent: '#ffffff', focus: '#0078bf',
  again: '#a63a52', hard: '#7a5a10', good: '#3e6b4f', easy: '#274060',
} as const;

export const stage = {
  mode: 'stage',
  bg: '#000000', canvas: '#000000',
  panel: '#0a0a0a', surface: '#0a0a0a',
  panel2: '#111111', surface2: '#111111',
  line: '#272727', border: '#272727', borderStrong: '#4d4d4d',
  ink: '#f2f2f2', text: '#f2f2f2',
  muted: '#c4c4c4', textMuted: '#c4c4c4',
  faint: '#a6a6a6', textSubtle: '#a6a6a6',
  inverse: '#f2f2f2', onInverse: '#000000',
  accent: '#5ec8e5', onAccent: '#000000', focus: '#5ec8e5',
  again: '#e77a8b', hard: '#d9b256', good: '#7fbf97', easy: '#7fa8d9',
} as const;

export const palettes = { sleeve, stage } as const;
export type PaletteName = keyof typeof palettes;
export type Palette = (typeof palettes)[PaletteName];

export const radius = { lg: 12, md: 8, sm: 4 } as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  base: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

// Helvetica lineage on every platform; no Menlo. The mono role is kept as a
// name because screens still use it for captions, but it resolves to system.
export const fontFamily = {
  display: 'System',
  ui: 'System',
  mono: 'System',
} as const;

// Legibility floor: no chrome copy below 13pt. Screens are read at a glance,
// not decoded; the numeral is the only thing allowed to dominate.
export const typeScale = {
  display: 28,
  title: 22,
  body: 16,
  small: 14,
  caption: 13,
  mono: 13,
  numeral: 56,
  statement: 26,
} as const;

/** Every control covers the 44pt square. */
export const target = 44;
