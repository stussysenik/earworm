import { palettes, type Palette } from './tokens';

type RoleValues = Record<string, string>;

function rolesOf(palette: Palette): RoleValues {
  return Object.fromEntries(Object.entries(palette).filter(([role]) => role !== 'mode'));
}

export const unoTheme = {
  light: rolesOf(palettes.sleeve),
  dark: rolesOf(palettes.stage),
} as const;
