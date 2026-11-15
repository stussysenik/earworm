import { useCallback, useState } from 'react';
import { FlatList, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { spacing, radius, target } from '@earworm/ui';
import { A11yPressable } from '@/components/A11yPressable';
import { TrackArtwork } from '@/components/TrackArtwork';
import { listLibrary, type LibraryTrack } from '@/lib/library';
import { formatDate, formatDuration } from '@/lib/format';
import { useTokens } from '@/theme';

export default function LibraryScreen() {
  const t = useTokens();
  const [search, setSearch] = useState('');
  const [rows, setRows] = useState<LibraryTrack[]>([]);

  useFocusEffect(
    useCallback(() => {
      setRows(listLibrary(search));
    }, [search]),
  );

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View
        style={{
          paddingHorizontal: spacing.lg,
          paddingTop: 56,
          paddingBottom: spacing.md,
          borderBottomWidth: 1,
          borderBottomColor: t.line,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
        }}
      >
        <A11yPressable
          label="Back"
          onPress={() => router.back()}
          style={{ height: target, width: target, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="chevron-back" size={24} color={t.muted} />
        </A11yPressable>
        <View style={{ flex: 1 }}>
          <Text accessibilityRole="header" style={{ color: t.ink, fontSize: 22, fontWeight: '800' }}>
            Library
          </Text>
          <Text style={{ color: t.faint, fontSize: 11, fontFamily: 'Menlo', marginTop: 2 }}>
            {rows.length} {rows.length === 1 ? 'TRACK' : 'TRACKS'}
            {search ? ' MATCHING' : ' · NEWEST FIRST'}
          </Text>
        </View>
      </View>

      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md }}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search title, artist, album"
          placeholderTextColor={t.faint}
          autoCorrect={false}
          clearButtonMode="while-editing"
          accessibilityLabel="Search library"
          style={{
            height: 44,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: t.line,
            backgroundColor: t.panel,
            paddingHorizontal: spacing.md,
            color: t.ink,
            fontSize: 14,
          }}
        />
      </View>

      <FlatList
        data={rows}
        keyExtractor={(item) => item.trackId}
        contentContainerStyle={{
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.sm,
          paddingBottom: spacing.xl,
        }}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          <View style={{ paddingTop: spacing.xl }}>
            <Text style={{ color: t.ink, fontWeight: '700', fontSize: 15 }}>
              {search ? 'Nothing matches that' : 'No tracks yet'}
            </Text>
            <Text style={{ color: t.muted, fontSize: 13, lineHeight: 20, marginTop: 6 }}>
              {search
                ? 'Clear the search to see everything saved on this phone.'
                : 'Sync Spotify in Settings — the library lands here, newest first.'}
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <A11yPressable
            label={`${item.title} by ${item.artist}. Added ${formatDate(item.addedAt)}. ${formatDuration(item.durationMs)}.`}
            onPress={() => router.push(`/track/${item.trackId}`)}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.md,
              paddingVertical: spacing.md,
              borderBottomWidth: 1,
              borderBottomColor: t.line,
            }}
          >
            <TrackArtwork title={item.title} size={44} />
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
        )}
      />
    </View>
  );
}
