import { useCallback, useMemo, useRef, useState } from 'react';
import { FlatList, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing, radius, target, typeScale } from '@earworm/ui';
import { A11yPressable } from '@/components/A11yPressable';
import { TrackArtwork } from '@/components/TrackArtwork';
import { TrackRow } from '@/components/TrackRow';
import {
  listAlbums,
  listArtists,
  listLibrary,
  type AlbumSummary,
  type ArtistSummary,
  type LibrarySort,
  type LibraryTrack,
} from '@/lib/library';
import { formatDate } from '@/lib/format';
import { useTokens } from '@/theme';

type Tab = 'songs' | 'artists' | 'albums';

const TABS: Array<{ id: Tab; label: string; placeholder: string }> = [
  { id: 'songs', label: 'SONGS', placeholder: 'Search title, artist, album' },
  { id: 'artists', label: 'ARTISTS', placeholder: 'Search artists' },
  { id: 'albums', label: 'ALBUMS', placeholder: 'Search albums' },
];

export default function LibraryScreen() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [tab, setTab] = useState<Tab>('songs');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<LibrarySort>('newest');
  const [songs, setSongs] = useState<LibraryTrack[]>([]);
  const songsRef = useRef<FlatList<LibraryTrack>>(null);
  const [artists, setArtists] = useState<ArtistSummary[]>([]);
  const [albums, setAlbums] = useState<AlbumSummary[]>([]);

  useFocusEffect(
    useCallback(() => {
      setSongs(listLibrary(search, sort));
      setArtists(listArtists(search));
      setAlbums(listAlbums(search));
    }, [search, sort]),
  );

  // A–Z index for the songs list — only in title order, where jumping has a
  // stable meaning. Letters present in the list become tap targets.
  const letterStarts = useMemo(() => {
    if (sort !== 'title') return new Map<string, number>();
    const map = new Map<string, number>();
    songs.forEach((item, index) => {
      const raw = (item.title.trim()[0] ?? '#').toUpperCase();
      const letter = raw >= 'A' && raw <= 'Z' ? raw : '#';
      if (!map.has(letter)) map.set(letter, index);
    });
    return map;
  }, [songs, sort]);

  const cell = Math.floor((width - spacing.lg * 2 - spacing.md) / 2);
  const active = TABS.find((entry) => entry.id === tab)!;
  const current = TABS.findIndex((entry) => entry.id === tab);
  // Arrow stepper: same position, same row, either thumb — no eye travel.
  const step = (direction: -1 | 1) =>
    setTab(TABS[(current + direction + TABS.length) % TABS.length].id);
  const count = tab === 'songs' ? songs.length : tab === 'artists' ? artists.length : albums.length;
  const noun = tab === 'songs' ? 'TRACK' : tab === 'artists' ? 'ARTIST' : 'ALBUM';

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
          <Text style={{ color: t.faint, fontSize: typeScale.caption, marginTop: 2 }}>
            {count} {count === 1 ? noun : `${noun}S`}
            {search ? ' MATCHING' : ''}
          </Text>
        </View>
        <A11yPressable
          label="Settings"
          onPress={() => router.push('/settings')}
          style={{ width: target, height: target, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="settings-outline" size={20} color={t.muted} />
        </A11yPressable>
      </View>

      <View style={{ paddingHorizontal: spacing.lg }}>
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder={active.placeholder}
          placeholderTextColor={t.faint}
          autoCorrect={false}
          clearButtonMode="while-editing"
          accessibilityLabel={active.placeholder}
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

      <View
        style={{
          flexDirection: 'row',
          gap: spacing.lg,
          paddingHorizontal: spacing.lg,
          borderBottomWidth: 1,
          borderBottomColor: t.line,
          marginTop: spacing.sm,
        }}
      >
        {TABS.map((entry) => {
          const on = entry.id === tab;
          return (
            <A11yPressable
              key={entry.id}
              label={`${entry.label.toLowerCase()} view`}
              onPress={() => setTab(entry.id)}
              style={{ paddingVertical: spacing.md }}
            >
              <Text
                style={{
                  color: on ? t.ink : t.faint,
                  fontWeight: '700',
                  fontSize: typeScale.small,
                  letterSpacing: 1.0,
                }}
              >
                {entry.label}
              </Text>
              <View
                style={{
                  height: 2,
                  marginTop: 6,
                  borderRadius: 1,
                  backgroundColor: on ? t.accent : 'transparent',
                }}
              />
            </A11yPressable>
          );
        })}
        <View style={{ marginLeft: 'auto', flexDirection: 'row', gap: spacing.xs }}>
          <A11yPressable label="Previous view" onPress={() => step(-1)} style={{ width: target, height: target, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="chevron-back" size={22} color={t.ink} />
          </A11yPressable>
          <A11yPressable label="Next view" onPress={() => step(1)} style={{ width: target, height: target, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="chevron-forward" size={22} color={t.ink} />
          </A11yPressable>
        </View>
      </View>

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.sm,
          paddingBottom: spacing.xs,
        }}
      >
        <Text
          style={{ flex: 1, color: t.faint, fontSize: typeScale.caption, letterSpacing: 0.8 }}
        >
          {tab === 'songs'
            ? sort === 'newest'
              ? 'NEWEST SAVED FIRST'
              : 'TITLE A–Z'
            : tab === 'artists'
              ? 'A–Z · NEWEST SAVE SHOWN'
              : 'NEWEST SAVED FIRST'}
        </Text>
        {tab === 'songs' ? (
          <A11yPressable
            label={sort === 'newest' ? 'Sorting by newest, switch to title' : 'Sorting by title, switch to newest'}
            onPress={() => setSort((value) => (value === 'newest' ? 'title' : 'newest'))}
            style={{
              paddingVertical: 5,
              paddingHorizontal: spacing.sm,
              borderRadius: radius.sm,
              borderWidth: 1,
              borderColor: t.line,
            }}
          >
            <Text style={{ color: t.muted, fontSize: typeScale.caption, letterSpacing: 0.6 }}>
              {sort === 'newest' ? 'DATE ↓' : 'A–Z ↑'}
            </Text>
          </A11yPressable>
        ) : null}
      </View>

      {tab === 'songs' ? (
        <FlatList
          ref={songsRef}
          data={songs}
          keyExtractor={(item) => item.trackId}
          getItemLayout={(_, index) => ({ length: 60, offset: 60 * index, index })}
          onScrollToIndexFailed={({ index }) => {
            songsRef.current?.scrollToOffset({ offset: 60 * index, animated: true });
          }}
          contentContainerStyle={{
            paddingHorizontal: spacing.lg,
            paddingBottom: spacing.xxl,
          }}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={16}
          windowSize={11}
          ListEmptyComponent={<Empty search={search} />}
          renderItem={({ item }) => <TrackRow item={item} />}
        />
      ) : null}

      {tab === 'songs' && sort === 'title' && letterStarts.size > 0 ? (
        <View
          accessibilityLabel="Jump to letter"
          style={{
            position: 'absolute',
            right: 2,
            top: 0,
            bottom: 0,
            justifyContent: 'center',
            alignItems: 'center',
          }}
          pointerEvents="box-none"
        >
          {['#', ...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'].map((letter) => {
            const index = letterStarts.get(letter);
            const present = index !== undefined;
            return (
              <A11yPressable
                key={letter}
                label={present ? `Jump to ${letter}` : `${letter} — no titles start with ${letter}`}
                disabled={!present}
                hitSlop={{ top: 2, bottom: 2, left: 6, right: 6 }}
                onPress={() => present && songsRef.current?.scrollToIndex({ index, animated: true })}
                style={{ height: 18, justifyContent: 'center', alignItems: 'center' }}
              >
                <Text
                  style={{
                    color: present ? t.accent : t.line,
                    fontSize: typeScale.caption,
                    fontWeight: '800',
                                      }}
                >
                  {letter}
                </Text>
              </A11yPressable>
            );
          })}
        </View>
      ) : null}

      {tab === 'artists' ? (
        <FlatList
          data={artists}
          keyExtractor={(item) => item.name}
          contentContainerStyle={{
            paddingHorizontal: spacing.lg,
            paddingBottom: spacing.xxl,
          }}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={16}
          windowSize={11}
          ListEmptyComponent={<Empty search={search} />}
          renderItem={({ item }) => <ArtistRow item={item} />}
        />
      ) : null}

      {tab === 'albums' ? (
        <FlatList
          data={albums}
          keyExtractor={(item) => item.album}
          numColumns={2}
          columnWrapperStyle={{ gap: spacing.md }}
          contentContainerStyle={{
            paddingHorizontal: spacing.lg,
            paddingTop: spacing.sm,
            paddingBottom: spacing.xxl,
          }}
          keyboardShouldPersistTaps="handled"
          initialNumToRender={10}
          windowSize={9}
          ListEmptyComponent={<Empty search={search} />}
          renderItem={({ item }) => <AlbumCell item={item} size={cell} />}
        />
      ) : null}
    </View>
  );
}

function ArtistRow({ item }: { item: ArtistSummary }) {
  const t = useTokens();
  return (
    <A11yPressable
      label={`${item.name}. ${item.total} ${item.total === 1 ? 'track' : 'tracks'}, newest ${formatDate(item.newest)}.`}
      onPress={() => router.push({ pathname: '/artist', params: { name: item.name } })}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingVertical: spacing.sm,
        borderBottomWidth: 1,
        borderBottomColor: t.line,
      }}
    >
      <TrackArtwork title={item.name} artworkUrl={null} size={44} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={{ color: t.ink, fontWeight: '700', fontSize: 15 }}>
          {item.name}
        </Text>
        <Text style={{ color: t.muted, fontSize: typeScale.caption, marginTop: 2 }}>
          {item.total} {item.total === 1 ? 'track' : 'tracks'} · newest {formatDate(item.newest)}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={t.faint} />
    </A11yPressable>
  );
}

function AlbumCell({ item, size }: { item: AlbumSummary; size: number }) {
  const t = useTokens();
  return (
    <A11yPressable
      label={`${item.album} by ${item.artist}. ${item.total} ${item.total === 1 ? 'track' : 'tracks'}.`}
      onPress={() => router.push({ pathname: '/album', params: { album: item.album } })}
      style={{ width: size, marginBottom: spacing.base }}
    >
      <TrackArtwork title={item.album} artworkUrl={item.artworkUrl} size={size} />
      <Text numberOfLines={1} style={{ color: t.ink, fontWeight: '700', fontSize: 13, marginTop: 6 }}>
        {item.album}
      </Text>
      <Text numberOfLines={1} style={{ color: t.muted, fontSize: typeScale.caption, marginTop: 2 }}>
        {item.artist} · {item.total}
      </Text>
    </A11yPressable>
  );
}

function Empty({ search }: { search: string }) {
  const t = useTokens();
  return (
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
  );
}
