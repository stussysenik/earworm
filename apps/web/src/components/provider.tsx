'use client';

import config from '@earworm/ui/tamagui.config';
import type { ReactNode } from 'react';
import { TamaguiProvider } from 'tamagui';

export function Provider({ children }: { children: ReactNode }) {
  return (
    <TamaguiProvider config={config} defaultTheme="light">
      {children}
    </TamaguiProvider>
  );
}
