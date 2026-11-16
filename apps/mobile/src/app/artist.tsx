import { useCallback, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing, target } from '@earworm/ui';
import { A11yPressable } from '@/components/A11yPressable';
import { TrackArtwork } from '@/components/TrackArtwork';
import { TrackRow } from '@/components/TrackRow';
import { listByArtist, type LibraryTrack } from '@/lib/library';
import { formatDate } from '@/lib/format';
import { useTokens } from '@/theme';

export default function ArtistScreen() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const { name } = useLocalSearchParams<{ name: string }>();
  const [rows, setRows] = useState<LibraryTrack[]>([]);

  useFocusEffect(
    useCallback(() => {
      setRows(name ? listByArtist(name) : []);
    }, [name]),
  );

  const newest = rows[0];
  const totalMs = rows.reduce((sum, row) => sum + row.durationMs, 0);
  const hours = Math.floor(totalMs / 3_600_000);
  const minutes = Math.round((totalMs % 3_600_000) / 60_000);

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
          ARTIST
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
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.base,
              paddingBottom: spacing.base,
              borderBottomWidth: 1,
              borderBottomColor: t.line,
              marginBottom: spacing.xs,
            }}
          >
            <TrackArtwork
              title={name ?? '?'}
              artworkUrl={newest?.artworkUrl ?? null}
              size={84}
            />
            <View style={{ flex: 1 }}>
              <Text
                accessibilityRole="header"
                style={{ color: t.ink, fontSize: 24, fontWeight: '800', letterSpacing: -0.4 }}
              >
                {name}
              </Text>
              <Text style={{ color: t.muted, fontSize: 12, marginTop: 4 }}>
                {rows.length} {rows.length === 1 ? 'track' : 'tracks'}
                {newest ? ` · newest ${formatDate(newest.addedAt)}` : ''}
              </Text>
              <Text style={{ color: t.faint, fontSize: 11, marginTop: 3 }}>
                {hours > 0 ? `${hours}H ` : ''}
                {minutes}MIN SAVED
              </Text>
            </View>
          </View>
        }
        ListEmptyComponent={
          <Text style={{ color: t.muted, fontSize: 13, marginTop: spacing.xl }}>
            No saved tracks by this artist.
          </Text>
        }
        renderItem={({ item }) => <TrackRow item={item} />}
      />
    </View>
  );
}
