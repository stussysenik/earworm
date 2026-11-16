import { Pressable, Text, type StyleProp, type ViewStyle } from 'react-native';
import { LAYOUT, radius, spacing, typeScale } from '@earworm/ui';
import { useTokens } from '@/theme';

export type ButtonVariant = 'solid' | 'outline' | 'quiet';

export interface ButtonProps {
  title: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

// Three variants only. Pressed and disabled are handled here, once, so no
// screen re-invents interaction feedback. A quiet button is still 44pt.
export function Button({
  title,
  onPress,
  variant = 'solid',
  disabled = false,
  style,
}: ButtonProps) {
  const t = useTokens();
  const filled = variant === 'solid';
  const bordered = variant === 'outline';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled }}
      disabled={disabled || !onPress}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: LAYOUT.controlHeight,
          alignItems: 'center' as const,
          justifyContent: 'center' as const,
          paddingHorizontal: spacing.base,
          borderRadius: radius.sm,
          borderCurve: 'continuous' as const,
          borderWidth: bordered ? LAYOUT.hairline : 0,
          borderColor: bordered ? t.line : 'transparent',
          backgroundColor: filled ? t.inverse : 'transparent',
          opacity: disabled ? 0.4 : pressed ? 0.72 : 1,
        },
        style,
      ]}
    >
      <Text
        style={{
          color: filled ? t.onInverse : bordered ? t.ink : t.muted,
          fontSize: typeScale.small,
          letterSpacing: 0.1,
          fontWeight: '500',
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}
