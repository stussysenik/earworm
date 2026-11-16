import { Tabs } from 'expo-router';
import type { TabsScreenOptions } from 'expo-router/build/layouts/Tabs';
import { useTokens } from '@/theme';
import { AppTabBar, type AppTabBarProps } from '@/components/AppTabBar';
import { readTabOrder } from '@/lib/tabOrder';

// Routes never move. Only the bar's display order is a preference, and AppTabBar
// reads it directly so a save applies without remounting the navigator.
export default function TabsLayout() {
  const t = useTokens();
  const order = readTabOrder();
  const options = {
    headerShown: false,
    contentStyle: { backgroundColor: t.bg },
  } as unknown as TabsScreenOptions;

  return (
    <Tabs
      // A navigator-level prop: screenOptions.tabBar is ignored by Expo Router.
      tabBar={(props) => <AppTabBar {...(props as AppTabBarProps)} />}
      screenOptions={options}
    >
      {order.map((name) => (
        <Tabs.Screen
          key={name}
          // The preference key "today" maps to the index.tsx route.
          name={name === 'today' ? 'index' : name}
        />
      ))}
    </Tabs>
  );
}
