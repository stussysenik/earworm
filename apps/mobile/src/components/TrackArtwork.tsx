import { Image } from 'expo-image';
import { Text, View } from 'react-native';
import { radius } from '@earworm/ui';
import { useTokens } from '@/theme';

interface Props {
  title: string;
  artworkUrl?: string | null;
  size?: number;
}

// Real cover when Spotify gave us one; a quiet initials square otherwise.
// Monochrome by rule — a generated hue would be decoration, not state.
export function TrackArtwork({ title, artworkUrl, size = 48 }: Props) {
  const t = useTokens();
  const corner = size >= 96 ? radius.lg : radius.sm;
  if (artworkUrl) {
    return (
      <Image
        source={{ uri: artworkUrl }}
        style={{ width: size, height: size, borderRadius: corner }}
        contentFit="cover"
        transition={120}
        cachePolicy="memory-disk"
        accessible={false}
      />
    );
  }
  return (
    <View
      accessible={false}
      style={{
        width: size,
        height: size,
        borderRadius: corner,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: t.panel2,
        borderWidth: 1,
        borderColor: t.line,
      }}
    >
      <Text style={{ color: t.muted, fontWeight: '500', fontSize: size * 0.34 }}>
        {initialsOf(title)}
      </Text>
    </View>
  );
}

export function MysteryArtwork({ size = 48 }: { size?: number }) {
  const t = useTokens();
  return (
    <View
      accessible={false}
      style={{
        width: size,
        height: size,
        borderRadius: radius.md,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: t.panel2,
        borderWidth: 1,
        borderColor: t.line,
      }}
    >
      <Text style={{ color: t.muted, fontWeight: '300', fontSize: size * 0.4 }}>?</Text>
    </View>
  );
}

function initialsOf(title: string): string {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '·';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}
