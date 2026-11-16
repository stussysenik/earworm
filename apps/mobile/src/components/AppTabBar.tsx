import { useSyncExternalStore, type ComponentProps } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTokens } from '@/theme';
import {
  getTabOrderVersion,
  readTabOrder,
  subscribeTabOrder,
} from '@/lib/tabOrder';

// The bar is ours, so order is a plain render of the preference — React
// Navigation cannot keep a stale screen order when the value changes.
export interface AppTabBarProps {
  state: { routes: Array<{ name: string }>; index: number };
  navigation: { navigate: (name: string) => void };
}

const ICONS: Record<string, ComponentProps<typeof Ionicons>['name']> = {
  today: 'today-outline',
  decks: 'layers-outline',
  library: 'albums-outline',
  stats: 'stats-chart-outline',
};

export function AppTabBar({ state, navigation }: AppTabBarProps) {
  useSyncExternalStore(subscribeTabOrder, getTabOrderVersion, getTabOrderVersion);
  const order = readTabOrder();
  const insets = useSafeAreaInsets();
  const t = useTokens();

  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        backgroundColor: t.bg,
        borderTopWidth: 1,
        borderTopColor: t.line,
        height: 55 + insets.bottom,
        paddingTop: 6,
        paddingBottom: insets.bottom,
      }}
    >
      {order.map((name) => {
        const routeName = name === 'today' ? 'index' : name;
        const focused = state.routes[state.index]?.name === routeName;
        const color = focused ? t.ink : t.faint;
        return (
          <Pressable
            key={name}
            accessibilityRole="tab"
            accessibilityLabel={name}
            accessibilityState={{ selected: focused }}
            accessibilityHint="Long press to arrange tabs"
            onPress={() => navigation.navigate(routeName)}
            onLongPress={() => router.push('/arrange')}
            style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2 }}
          >
            <Ionicons name={ICONS[name] ?? ICONS.today} size={20} color={color} />
            <Text style={{ color, fontSize: 13, letterSpacing: 0.5 }}>{name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}
