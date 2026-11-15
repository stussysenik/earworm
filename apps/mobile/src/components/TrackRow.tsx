import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { spacing } from '@earworm/ui';
import { A11yPressable } from '@/components/A11yPressable';
import { TrackArtwork } from '@/components/TrackArtwork';
import { formatDate, formatDuration } from '@/lib/format';
import type { LibraryTrack } from '@/lib/library';
import { useTokens } from '@/theme';

// One row shape for songs, artists' tracks and album tracklists — the right
// column always answers "when did this land, how long is it".
export function TrackRow({ item }: { item: LibraryTrack }) {
  const t = useTokens();
  return (
    <A11yPressable
      label={`${item.title} by ${item.artist}. Added ${formatDate(item.addedAt)}. ${formatDuration(item.durationMs)}.`}
      onPress={() => router.push({ pathname: '/track/[id]', params: { id: item.trackId } })}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingVertical: spacing.sm,
        borderBottomWidth: 1,
        borderBottomColor: t.line,
      }}
    >
      <TrackArtwork title={item.title} artworkUrl={item.artworkUrl} size={44} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ color: t.ink, fontWeight: '700', fontSize: 15 }}>
          {item.title}
        </Text>
        <Text numberOfLines={1} style={{ color: t.muted, fontSize: 12, marginTop: 2 }}>
          {item.artist}
          {item.album ? ` · ${item.album}` : ''}
        </Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={{ color: t.faint, fontSize: 10, fontFamily: 'Menlo' }}>
          {formatDate(item.addedAt)}
        </Text>
        <Text style={{ color: t.faint, fontSize: 10, fontFamily: 'Menlo', marginTop: 3 }}>
          {formatDuration(item.durationMs)}
        </Text>
      </View>
    </A11yPressable>
  );
}
