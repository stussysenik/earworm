import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ThemeProvider, useTheme } from '@/theme';
import { ensureDemoLibrary } from '@/lib/seed';

export default function RootLayout() {
  useEffect(() => {
    // Demo library first, so a fresh build always opens to a working deck.
    ensureDemoLibrary();
  }, []);

  return (
    <ThemeProvider>
      <RootStack />
    </ThemeProvider>
  );
}

function RootStack() {
  const { palette, mode } = useTheme();
  return (
    <>
      <StatusBar style={mode === 'stage' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: palette.bg },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="arrange" options={{ presentation: 'formSheet' }} />
        <Stack.Screen name="login" />
        <Stack.Screen name="artist" />
        <Stack.Screen name="album" />
        <Stack.Screen name="track/[id]" />
        <Stack.Screen name="review" />
        <Stack.Screen name="session" />
        <Stack.Screen name="streak" />
        <Stack.Screen name="settings" />
      </Stack>
    </>
  );
}
