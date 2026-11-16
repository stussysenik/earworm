import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing, target, typeScale } from '@earworm/ui';
import { A11yPressable } from '@/components/A11yPressable';
import { useTokens } from '@/theme';

// One header shape for every tab. The safe area belongs here, not in each
// screen: the title and actions stay clear of the status bar and Dynamic Island.
export function TabHeader({ title, action }: { title: ReactNode; action?: ReactNode }) {
  const t = useTokens();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{
        paddingTop: insets.top,
        paddingHorizontal: spacing.lg,
        borderBottomWidth: 1,
        borderBottomColor: t.line,
      }}
    >
      <View
        style={{
          minHeight: 52,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacing.sm,
        }}
      >
        {typeof title === 'string' ? (
          <Text accessibilityRole="header" style={{ color: t.ink, fontSize: typeScale.title, fontWeight: '600', letterSpacing: -0.2 }}>
            {title}
          </Text>
        ) : (
          title
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          {action}
          <A11yPressable
            label="Settings"
            onPress={() => router.push('/settings')}
            style={{ width: target, height: target, alignItems: 'center', justifyContent: 'center' }}
          >
            <Ionicons name="settings-outline" size={20} color={t.muted} />
          </A11yPressable>
        </View>
      </View>
    </View>
  );
}
