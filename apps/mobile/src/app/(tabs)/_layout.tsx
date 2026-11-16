import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '@/theme';

// The mock's IA: four tabs — Today, Decks, Library, Stats. Review, track,
// artist, album, settings and streak are pushed on top (no tab bar there).
const TABS = [
  { name: 'index', label: 'TODAY', icon: 'today-outline' },
  { name: 'decks', label: 'DECKS', icon: 'layers-outline' },
  { name: 'library', label: 'LIBRARY', icon: 'albums-outline' },
  { name: 'stats', label: 'STATS', icon: 'stats-chart-outline' },
] as const;

export default function TabsLayout() {
  const { palette } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: palette.panel,
          borderTopColor: palette.line,
          height: 78,
          paddingTop: 10,
        },
        tabBarActiveTintColor: palette.accent,
        tabBarInactiveTintColor: palette.faint,
        tabBarLabelStyle: {
          fontFamily: 'Menlo',
          fontSize: 9.5,
          letterSpacing: 0.4,
        },
      }}
    >
      {TABS.map(({ name, label, icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            tabBarLabel: label,
            tabBarIcon: ({ color }) => <Ionicons name={icon} size={21} color={color as string} />,
          }}
        />
      ))}
    </Tabs>
  );
}
