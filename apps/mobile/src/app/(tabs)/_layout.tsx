import { Pressable } from 'react-native';
import { router, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTokens } from '@/theme';
import { DEFAULT_TAB_ORDER, readTabOrder } from '@/lib/tabOrder';

type TabIcon = 'today-outline' | 'layers-outline' | 'albums-outline' | 'stats-chart-outline';
const TABS: Record<string, { label: string; icon: TabIcon }> = {
  today: { label: 'Today', icon: 'today-outline' },
  decks: { label: 'Decks', icon: 'layers-outline' },
  library: { label: 'Library', icon: 'albums-outline' },
  stats: { label: 'Stats', icon: 'stats-chart-outline' },
};

// Routes never move. Only the bar's display order is a preference, read at
// mount; arrange reloads JS once so a saved order reaches this navigator.
export default function TabsLayout() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const order = readTabOrder();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: t.bg,
          borderTopColor: t.line,
          height: 55 + insets.bottom,
          paddingTop: 6,
          paddingBottom: insets.bottom,
        },
        tabBarActiveTintColor: t.ink,
        tabBarInactiveTintColor: t.faint,
        tabBarLabelStyle: { fontSize: 13, letterSpacing: 0.5 },
      }}
    >
      {order.map((name) => {
        const meta = TABS[name] ?? TABS[DEFAULT_TAB_ORDER[0]];
        return (
          <Tabs.Screen
            key={name}
            // The preference key "today" maps to the index.tsx route.
            name={name === 'today' ? 'index' : name}
            options={{
              tabBarLabel: meta.label,
              tabBarIcon: ({ color }) => (
                <Ionicons name={meta.icon} size={20} color={color as string} />
              ),
              tabBarButton: (props) => {
                const { children, onPress, accessibilityLabel, accessibilityState, style, testID } = props;
                return (
                  <Pressable
                    onPress={onPress}
                    onLongPress={() => router.push('/arrange')}
                    accessibilityRole="button"
                    accessibilityLabel={accessibilityLabel}
                    accessibilityState={accessibilityState}
                    accessibilityHint="Long press to arrange tabs"
                    style={style}
                    testID={testID ?? `tab-${name}`}
                  >
                    {children}
                  </Pressable>
                );
              },
            }}
          />
        );
      })}
    </Tabs>
  );
}
