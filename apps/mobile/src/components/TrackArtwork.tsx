import { Image } from 'expo-image';
import { Text, View } from 'react-native';
import { useTokens } from '@/theme';

interface Props {
  title: string;
  artworkUrl?: string | null;
  size?: number;
}

// Real cover when Spotify gave us one; the riso tile is the fallback so a
// missing image never leaves a hole in the row.
export function TrackArtwork({ title, artworkUrl, size = 48 }: Props) {
  const t = useTokens();
  if (artworkUrl) {
    return (
      <Image
        source={{ uri: artworkUrl }}
        style={{ width: size, height: size, borderRadius: size >= 96 ? 16 : 10 }}
        contentFit="cover"
        transition={120}
        cachePolicy="memory-disk"
        accessible={false}
      />
    );
  }
  const hue = hashString(title) % 360;
  const initials = initialsOf(title);
  return (
    <View
      accessible={false}
      style={{
        width: size,
        height: size,
        borderRadius: size >= 96 ? 16 : 10,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: `hsl(${hue} 45% 32%)`,
      }}
    >
      <Text
        style={{
          color: '#F8F4EA',
          fontWeight: '800',
          fontSize: size * 0.36,
          letterSpacing: 0.5,
        }}
      >
        {initials}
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
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: t.panel2,
        borderWidth: 1,
        borderColor: t.line,
      }}
    >
      <Text style={{ color: t.muted, fontWeight: '800', fontSize: size * 0.4 }}>?</Text>
    </View>
  );
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function initialsOf(title: string): string {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '·';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}
