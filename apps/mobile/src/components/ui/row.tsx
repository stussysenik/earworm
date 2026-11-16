import { Text, View } from 'react-native';
import { LAYOUT, spacing, typeScale } from '@earworm/ui';
import { A11yPressable } from '@/components/A11yPressable';
import { useTokens } from '@/theme';

export interface RowProps {
  glyph?: string;
  title: string;
  subtitle?: string;
  value?: string;
  chevron?: boolean;
  onPress?: () => void;
}

// One list row: source glyph, noun, quiet detail, value, optional next arrow.
// Why here: the deck, library and settings screens all read as this same row.
export function Row({ glyph, title, subtitle, value, chevron, onPress }: RowProps) {
  const t = useTokens();
  const content = (
    <>
      {glyph ? (
        <Text style={{ width: 22, color: t.faint, fontSize: typeScale.caption, letterSpacing: 0.7 }}>
          {glyph}
        </Text>
      ) : null}
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text
          numberOfLines={1}
          style={{ color: t.ink, fontSize: typeScale.body, lineHeight: 21 }}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text
            numberOfLines={1}
            style={{ color: t.faint, fontSize: typeScale.caption, lineHeight: 18, letterSpacing: 0.3 }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {value ? (
        <Text
          style={{
            color: t.ink,
            fontSize: typeScale.body,
            fontWeight: '500',
            fontVariant: ['tabular-nums'],
          }}
        >
          {value}
        </Text>
      ) : null}
      {chevron ? <Text style={{ color: t.faint, fontSize: 15 }}>›</Text> : null}
    </>
  );

  const rowStyle = {
    minHeight: LAYOUT.rowHeight,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: spacing.md,
    borderBottomWidth: LAYOUT.hairline,
    borderBottomColor: t.line,
  };

  if (!onPress) return <View style={rowStyle}>{content}</View>;

  return (
    <A11yPressable label={`${title}${value ? `, ${value}` : ''}`} onPress={onPress} style={rowStyle}>
      {content}
    </A11yPressable>
  );
}
