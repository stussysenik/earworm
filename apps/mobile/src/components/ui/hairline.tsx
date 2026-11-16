import { View } from 'react-native';
import { LAYOUT } from '@earworm/ui';
import { useTokens } from '@/theme';

// The only divider in the system. Space and one physical pixel separate things;
// a surface plus a border plus a radius would be a card, which is not allowed.
export function Hairline({ vertical = false }: { vertical?: boolean }) {
  const t = useTokens();
  return (
    <View
      accessible={false}
      style={
        vertical
          ? { width: LAYOUT.hairline, alignSelf: 'stretch', backgroundColor: t.line }
          : { height: LAYOUT.hairline, alignSelf: 'stretch', backgroundColor: t.line }
      }
    />
  );
}
