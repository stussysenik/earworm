import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';
import { palettes, type Palette, type PaletteName } from '@earworm/ui';
import { getSetting, setSetting } from '@/lib/db';

export type ThemeOverride = 'system' | PaletteName;

type ResolvedMode = PaletteName;

interface ThemeContextValue {
  palette: Palette;
  mode: ResolvedMode;
  override: ThemeOverride;
  setOverride: (override: ThemeOverride) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

// Default is system; one tap flips (design.md §M8).
export function ThemeProvider({ children }: { children: ReactNode }) {
  const scheme = useColorScheme();
  const [override, setOverrideState] = useState<ThemeOverride>(
    () => (getSetting('themeOverride', 'system') as ThemeOverride) ?? 'system',
  );

  useEffect(() => {
    setOverrideState(getSetting('themeOverride', 'system') as ThemeOverride);
  }, []);

  const mode: ResolvedMode =
    override === 'system' ? (scheme === 'dark' ? 'stage' : 'sleeve') : override;
  const palette = palettes[mode];

  const setOverride = useCallback((next: ThemeOverride) => {
    setOverrideState(next);
    setSetting('themeOverride', next);
  }, []);

  const value = useMemo(
    () => ({ palette, mode, override, setOverride }),
    [palette, mode, override, setOverride],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}

export function useTokens(): Palette {
  return useTheme().palette;
}

// Palette hex + opacity suffix — keeps hairlines and ghost fills beside the tokens.
export function withAlpha(hex: string, alpha: string): string {
  const cleaned = hex.replace('#', '');
  return `#${cleaned}${alpha}`;
}
