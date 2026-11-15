import type { ReactNode } from 'react';
import {
  Pressable,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

interface Props extends Omit<PressableProps, 'style'> {
  label: string;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
}

// Every interactive element routes through here: accessibilityLabel and a
// pressed state are not optional in this app (design.md §M10).
export function A11yPressable({ label, style, children, ...rest }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={8}
      style={({ pressed }) => [style, pressed && { opacity: 0.85 }]}
      {...rest}
    >
      {children}
    </Pressable>
  );
}
