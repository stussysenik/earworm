import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Provider } from '../src/components/provider';
import './globals.css';

export const metadata: Metadata = {
  title: 'earworm',
  description: 'Aural memory trainer',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Provider>{children}</Provider>
      </body>
    </html>
  );
}
