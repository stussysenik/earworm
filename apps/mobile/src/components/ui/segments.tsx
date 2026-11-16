import { Pressable, Text, View } from 'react-native';
import { LAYOUT, typeScale } from '@earworm/ui';
import { useTokens } from '@/theme';

export interface SegmentsProps {
  options: readonly string[];
  value: string;
  onChange: (value: string) => void;
}

// A segmented control shows the value it holds: the active segment carries a
// 2px accent underline, not a filled pill. Every segment is 44pt tall.
export function Segments({ options, value, onChange }: SegmentsProps) {
  const t = useTokens();
  return (
    <View style={{ flexDirection: 'row', borderBottomWidth: LAYOUT.hairline, borderBottomColor: t.line }}>
      {options.map((option) => {
        const active = option === value;
        return (
          <Pressable
            key={option}
            accessibilityRole="button"
            accessibilityLabel={option}
            accessibilityState={{ selected: active }}
            onPress={() => onChange(option)}
            style={{
              flex: 1,
              minHeight: LAYOUT.controlHeight,
              alignItems: 'center',
              justifyContent: 'center',
              borderBottomWidth: active ? LAYOUT.focusRing : 0,
              borderBottomColor: t.accent,
            }}
          >
            <Text
              style={{
                color: active ? t.ink : t.muted,
                fontSize: typeScale.caption,
                letterSpacing: 0.7,
                fontWeight: active ? '500' : '400',
              }}
            >
              {option}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
