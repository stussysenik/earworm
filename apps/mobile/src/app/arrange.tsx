import { useRef, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { reloadAppAsync } from 'expo';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing, target, typeScale } from '@earworm/ui';
import { A11yPressable } from '@/components/A11yPressable';
import { Button } from '@/components/ui';
import { readTabOrder, resetTabOrder, saveTabOrder } from '@/lib/tabOrder';
import { useTokens } from '@/theme';

// Reordering is a preference, not a navigation rebuild. The four routes stay
// exactly where they are; only the order the bar renders in changes.
// Expo Router keeps the navigator's screen order from first mount, so a save
// needs one JS reload for the bar to pick it up.
export default function ArrangeScreen() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const [order, setOrder] = useState<string[]>(() => readTabOrder());
  const initialOrder = useRef(order.join(','));

  const close = () => {
    if (order.join(',') !== initialOrder.current) {
      void reloadAppAsync('tab order changed').catch(() => router.back());
      return;
    }
    router.back();
  };

  const move = (index: number, direction: -1 | 1) => {
    const next = [...order];
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= next.length) return;
    [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
    setOrder(saveTabOrder(next));
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ minHeight: 52 + insets.top, paddingTop: insets.top, paddingHorizontal: spacing.lg, borderBottomWidth: 1, borderBottomColor: t.line, flexDirection: 'row', alignItems: 'center' }}>
        <A11yPressable label="Close" onPress={close} style={{ width: target, height: target, justifyContent: 'center' }}>
          <Ionicons name="close" size={20} color={t.ink} />
        </A11yPressable>
        <Text accessibilityRole="header" style={{ flex: 1, textAlign: 'center', color: t.ink, fontSize: typeScale.title, fontWeight: '600', letterSpacing: -0.2 }}>
          arrange tabs
        </Text>
        <View style={{ width: target }} />
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl }}>
        <Text style={{ color: t.faint, fontSize: typeScale.caption, lineHeight: 16, marginTop: spacing.lg, marginBottom: spacing.base }}>
          the order is yours, always. long-press any tab to return here.
        </Text>

        {order.map((name, index) => (
          <View
            key={name}
            style={{
              minHeight: 60,
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.md,
              borderBottomWidth: 1,
              borderBottomColor: t.line,
            }}
          >
            <Text style={{ color: t.faint, fontSize: 15, width: 20 }}>≡</Text>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.ink, fontSize: typeScale.body, lineHeight: 21 }}>{name}</Text>
              <Text style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 0.7 }}>
                {index + 1} of {order.length}
              </Text>
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.xs }}>
              <A11yPressable
                label={`Move ${name} up`}
                onPress={() => move(index, -1)}
                disabled={index === 0}
                style={{ width: target, height: target, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: t.line, borderRadius: 4, opacity: index === 0 ? 0.35 : 1 }}
              >
                <Text style={{ color: t.ink, fontSize: 15 }}>↑</Text>
              </A11yPressable>
              <A11yPressable
                label={`Move ${name} down`}
                onPress={() => move(index, 1)}
                disabled={index === order.length - 1}
                style={{ width: target, height: target, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: t.line, borderRadius: 4, opacity: index === order.length - 1 ? 0.35 : 1 }}
              >
                <Text style={{ color: t.ink, fontSize: 15 }}>↓</Text>
              </A11yPressable>
            </View>
          </View>
        ))}

        <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.lg }}>
          <Button title="reset" variant="outline" onPress={() => setOrder(resetTabOrder())} />
          <Button title="done" onPress={close} />
        </View>
      </ScrollView>
    </View>
  );
}
