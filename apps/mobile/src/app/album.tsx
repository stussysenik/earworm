import { useCallback, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing, target } from '@earworm/ui';
import { A11yPressable } from '@/components/A11yPressable';
import { TrackArtwork } from '@/components/TrackArtwork';
import { TrackRow } from '@/components/TrackRow';
import { listByAlbum, type LibraryTrack } from '@/lib/library';
import { formatDate } from '@/lib/format';
import { useTokens } from '@/theme';

export default function AlbumScreen() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const { album } = useLocalSearchParams<{ album: string }>();
  const [rows, setRows] = useState<LibraryTrack[]>([]);

  useFocusEffect(
    useCallback(() => {
      setRows(album ? listByAlbum(album) : []);
    }, [album]),
  );

  const newest = rows[0];
  const artist = newest?.artist ?? '';

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View
        style={{
          paddingHorizontal: spacing.lg,
          paddingTop: insets.top + spacing.md,
          paddingBottom: spacing.md,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
        }}
      >
        <A11yPressable
          label="Back to library"
          onPress={() => router.back()}
          style={{ height: target, width: target, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="chevron-back" size={24} color={t.muted} />
        </A11yPressable>
        <Text style={{ color: t.faint, fontSize: 10, letterSpacing: 1.6 }}>
          ALBUM
        </Text>
      </View>

      <FlatList
        data={rows}
        keyExtractor={(item) => item.trackId}
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingBottom: spacing.xxl,
        }}
        ListHeaderComponent={
          <View style={{ paddingBottom: spacing.base }}>
            <View style={{ flexDirection: 'row', gap: spacing.base, alignItems: 'center' }}>
              <TrackArtwork
                title={album ?? '?'}
                artworkUrl={newest?.artworkUrl ?? null}
                size={104}
              />
              <View style={{ flex: 1 }}>
                <Text
                  accessibilityRole="header"
                  style={{ color: t.ink, fontSize: 22, fontWeight: '800', letterSpacing: -0.4 }}
                >
                  {album}
                </Text>
                {artist ? (
                  <A11yPressable
                    label={`Open artist ${artist}`}
                    onPress={() => router.push({ pathname: '/artist', params: { name: artist } })}
                    style={{ alignSelf: 'flex-start', paddingVertical: 4 }}
                  >
                    <Text style={{ color: t.accent, fontSize: 13, fontWeight: '600' }}>
                      {artist} →
                    </Text>
                  </A11yPressable>
                ) : null}
                <Text style={{ color: t.muted, fontSize: 12, marginTop: 4 }}>
                  {rows.length} {rows.length === 1 ? 'track' : 'tracks'}
                  {newest ? ` · newest ${formatDate(newest.addedAt)}` : ''}
                </Text>
              </View>
            </View>
            <View
              style={{
                height: 1,
                backgroundColor: t.line,
                marginTop: spacing.base,
              }}
            />
          </View>
        }
        ListEmptyComponent={
          <Text style={{ color: t.muted, fontSize: 13, marginTop: spacing.lg }}>
            No saved tracks on this album.
          </Text>
        }
        renderItem={({ item }) => <TrackRow item={item} />}
      />
    </View>
  );
}
