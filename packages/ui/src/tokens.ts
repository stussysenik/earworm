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
// Scandinavian Quiet (owner-approved mock 2026-11-25). The neutral steps are
// alpha black over #ffffff (64% -> #5c5c5c, 56% -> #707070, 10% -> #e5e5e5)
// precomputed as hex because the RN token consumer and the contrast gate need
// opaque values. Channel spread stays zero; grade colours stay semantic.
export const sleeve = {
  mode: 'sleeve',
  bg: '#ffffff', canvas: '#ffffff',
  panel: '#ffffff', surface: '#ffffff',
  panel2: '#f5f5f5', surface2: '#f5f5f5',
  line: '#e5e5e5', border: '#e5e5e5', borderStrong: '#d1d1d1',
  ink: '#000000', text: '#000000',
  muted: '#5c5c5c', textMuted: '#5c5c5c',
  faint: '#707070', textSubtle: '#707070',
  inverse: '#000000', onInverse: '#ffffff',
  accent: '#000000', onAccent: '#ffffff', focus: '#000000',
  again: '#a63a52', hard: '#7a5a10', good: '#3e6b4f', easy: '#274060',
} as const;

// Dark is a proved variant of the same ladder: 56% white on #0a0a0a -> #939393,
// 36% -> #626262, borders invert almost exactly.
export const stage = {
  mode: 'stage',
  bg: '#0a0a0a', canvas: '#0a0a0a',
  panel: '#0a0a0a', surface: '#0a0a0a',
  panel2: '#111111', surface2: '#111111',
  line: '#272727', border: '#272727', borderStrong: '#4d4d4d',
  ink: '#f2f2f2', text: '#f2f2f2',
  muted: '#939393', textMuted: '#939393',
  faint: '#626262', textSubtle: '#626262',
  inverse: '#f2f2f2', onInverse: '#0a0a0a',
  accent: '#f2f2f2', onAccent: '#0a0a0a', focus: '#f2f2f2',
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
