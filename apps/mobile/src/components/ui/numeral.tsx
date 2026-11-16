import { Text, View } from 'react-native';
import { spacing, typeScale } from '@earworm/ui';
import { useTokens } from '@/theme';

// The signature composition: one oversized tabular numeral, one quiet label.
// Why here: every screen opens with a number, and the size must never be local.
export function Numeral({ value, label }: { value: string | number; label: string }) {
  const t = useTokens();
  return (
    <View>
      <Text
        accessibilityRole="header"
        style={{
          color: t.ink,
          fontSize: typeScale.numeral,
          lineHeight: 60,
          letterSpacing: -2.8,
          fontWeight: '500',
          fontVariant: ['tabular-nums'],
        }}
      >
        {value}
      </Text>
      <Text
        style={{
          color: t.muted,
          fontSize: typeScale.body,
          lineHeight: 22,
          letterSpacing: 0.2,
          marginTop: spacing.xs,
        }}
      >
        {label}
      </Text>
    </View>
  );
}
