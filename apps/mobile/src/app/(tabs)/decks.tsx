import { useCallback, useMemo, useState } from 'react';
import { Alert, ScrollView, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { spacing, radius, target } from '@earworm/ui';
import { A11yPressable } from '@/components/A11yPressable';
import {
  countDeckMatches,
  createDeck,
  decadeFacets,
  describeDeck,
  getActiveDeckId,
  listDecks,
  listPlaylistDecks,
  removeDeck,
  setActiveDeck,
  type Deck,
  type DeckDefaultMode,
  type PlaylistDeck,
} from '@/lib/decks';
import { genreFacets, type GenreFacet } from '@/lib/genres';
import { useTokens } from '@/theme';
import type { OrderMode } from '@earworm/core';

const ORDER_OPTIONS: Array<{ value: OrderMode; label: string }> = [
  { value: 'due', label: 'DUE' },
  { value: 'random', label: 'RANDOM' },
  { value: 'hardest', label: 'HARDEST' },
  { value: 'newest', label: 'NEWEST' },
];
const MODE_OPTIONS: Array<{ value: DeckDefaultMode; label: string }> = [
  { value: 'id', label: 'SONG ID' },
  { value: 'lyrics', label: 'LYRICS' },
];

export default function DecksScreen() {
  const t = useTokens();
  const [decks, setDecks] = useState<Deck[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [playlistDecks, setPlaylistDecks] = useState<PlaylistDeck[]>([]);
  const [name, setName] = useState('');
  const [decade, setDecade] = useState<number | null>(null);
  const [genre, setGenre] = useState<string | null>(null);
  const [artist, setArtist] = useState('');
  const [orderMode, setOrderMode] = useState<OrderMode>('due');
  const [defaultMode, setDefaultMode] = useState<DeckDefaultMode>('id');
  const [decades, setDecades] = useState<Array<{ decade: number; count: number }>>([]);
  const [genres, setGenres] = useState<GenreFacet[]>([]);

  useFocusEffect(
    useCallback(() => {
      setDecks(listDecks());
      setActiveId(getActiveDeckId());
      setPlaylistDecks(listPlaylistDecks());
      setDecades(decadeFacets().slice(0, 6));
      setGenres(genreFacets(8));
    }, []),
  );

  const filter = useMemo(
    () => ({
      decade: decade ?? undefined,
      genre: genre ?? undefined,
      artist: artist.trim() ? artist.trim() : undefined,
    }),
    [decade, genre, artist],
  );
  const matchCount = useMemo(() => countDeckMatches(filter), [filter]);
  const canCreate = name.trim().length > 0;

  const create = useCallback(() => {
    if (!canCreate) return;
    createDeck({ name: name.trim(), filter, orderMode, defaultMode });
    setName('');
    setDecade(null);
    setGenre(null);
    setArtist('');
    setOrderMode('due');
    setDefaultMode('id');
    setDecks(listDecks());
  }, [canCreate, name, filter, orderMode, defaultMode]);

  const start = useCallback((deck: Deck) => {
    setActiveDeck(deck.id);
    router.push('/review');
  }, []);

  const remove = useCallback((deck: Deck) => {
    Alert.alert('Delete deck?', `“${deck.name}” disappears. Tracks and history stay.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          removeDeck(deck.id);
          setDecks(listDecks());
          setActiveId(getActiveDeckId());
        },
      },
    ]);
  }, []);

  const clearActive = useCallback(() => {
    setActiveDeck(null);
    setActiveId(null);
  }, []);

  const chip = (selected: boolean) => ({
    paddingVertical: 7,
    paddingHorizontal: spacing.md,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: selected ? t.accent : t.line,
    backgroundColor: selected ? t.accent : 'transparent',
  });
  const chipText = (selected: boolean) => ({
    color: selected ? t.onAccent : t.muted,
    fontSize: 11,
    fontFamily: 'Menlo' as const,
    letterSpacing: 1,
  });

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
          gap: spacing.md,
        }}
      >
        <A11yPressable
          label="Back"
          onPress={() => router.back()}
          style={{ width: target, height: target, justifyContent: 'center' }}
        >
          <Ionicons name="chevron-back" size={24} color={t.ink} />
        </A11yPressable>
        <View>
          <Text accessibilityRole="header" style={{ color: t.ink, fontSize: 22, fontWeight: '800', letterSpacing: -0.5 }}>
            Decks
          </Text>
          <Text style={{ color: t.faint, fontSize: 9, fontFamily: 'Menlo', letterSpacing: 2 }}>
            NAMED PRESETS OVER YOUR LIBRARY
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.xl }}>
        {/* Create */}
        <View style={{ gap: spacing.md }}>
          <Text style={{ color: t.faint, fontSize: 10, fontFamily: 'Menlo', letterSpacing: 2 }}>
            NEW DECK
          </Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="DECK NAME — e.g. CARTI ONLY"
            placeholderTextColor={t.faint}
            autoCapitalize="characters"
            style={{
              color: t.ink,
              borderWidth: 1,
              borderColor: t.line,
              borderRadius: radius.sm,
              paddingHorizontal: spacing.md,
              height: target,
              fontFamily: 'Menlo',
              fontSize: 13,
              letterSpacing: 1,
            }}
          />

          {decades.length > 0 ? (
            <View style={{ gap: 6 }}>
              <Text style={{ color: t.faint, fontSize: 9, fontFamily: 'Menlo', letterSpacing: 2 }}>DECADE</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {decades.map(({ decade: d, count }) => (
                  <A11yPressable
                    key={d}
                    label={`Filter deck to the ${d}s, ${count} tracks`}
                    onPress={() => setDecade(decade === d ? null : d)}
                    style={chip(decade === d)}
                  >
                    <Text style={chipText(decade === d)}>{d}S · {count}</Text>
                  </A11yPressable>
                ))}
              </View>
            </View>
          ) : null}

          {genres.length > 0 ? (
            <View style={{ gap: 6 }}>
              <Text style={{ color: t.faint, fontSize: 9, fontFamily: 'Menlo', letterSpacing: 2 }}>GENRE</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {genres.map(({ genre: g, count }) => (
                  <A11yPressable
                    key={g}
                    label={`Filter deck to ${g}, ${count} tracks`}
                    onPress={() => setGenre(genre === g ? null : g)}
                    style={chip(genre === g)}
                  >
                    <Text style={chipText(genre === g)}>{g.toUpperCase()} · {count}</Text>
                  </A11yPressable>
                ))}
              </View>
            </View>
          ) : (
            <Text style={{ color: t.faint, fontSize: 9, fontFamily: 'Menlo', letterSpacing: 1 }}>
              SYNC GENRES IN SETTINGS TO FILTER BY GENRE
            </Text>
          )}

          <TextInput
            value={artist}
            onChangeText={setArtist}
            placeholder="ARTIST — substring, e.g. carti"
            placeholderTextColor={t.faint}
            autoCapitalize="none"
            autoCorrect={false}
            style={{
              color: t.ink,
              borderWidth: 1,
              borderColor: t.line,
              borderRadius: radius.sm,
              paddingHorizontal: spacing.md,
              height: target,
              fontFamily: 'Menlo',
              fontSize: 13,
            }}
          />

          <View style={{ gap: 6 }}>
            <Text style={{ color: t.faint, fontSize: 9, fontFamily: 'Menlo', letterSpacing: 2 }}>ORDER</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {ORDER_OPTIONS.map(({ value, label }) => (
                <A11yPressable
                  key={value}
                  label={`Deck order: ${label}`}
                  onPress={() => setOrderMode(value)}
                  style={chip(orderMode === value)}
                >
                  <Text style={chipText(orderMode === value)}>{label}</Text>
                </A11yPressable>
              ))}
            </View>
          </View>

          <View style={{ gap: 6 }}>
            <Text style={{ color: t.faint, fontSize: 9, fontFamily: 'Menlo', letterSpacing: 2 }}>DEFAULT PROMPT</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              {MODE_OPTIONS.map(({ value, label }) => (
                <A11yPressable
                  key={value}
                  label={`Deck prompt: ${label}`}
                  onPress={() => setDefaultMode(value)}
                  style={chip(defaultMode === value)}
                >
                  <Text style={chipText(defaultMode === value)}>{label}</Text>
                </A11yPressable>
              ))}
            </View>
          </View>

          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ color: t.muted, fontSize: 10, fontFamily: 'Menlo', letterSpacing: 1.4 }}>
              MATCHES {matchCount} TRACKS
            </Text>
            <A11yPressable
              label="Create deck"
              onPress={create}
              disabled={!canCreate}
              style={{
                backgroundColor: canCreate ? t.accent : t.panel2,
                paddingVertical: 10,
                paddingHorizontal: spacing.lg,
                borderRadius: radius.sm,
                opacity: canCreate ? 1 : 0.6,
              }}
            >
              <Text style={{ color: canCreate ? t.onAccent : t.muted, fontWeight: '800', letterSpacing: 1.4, fontSize: 12 }}>
                CREATE DECK
              </Text>
            </A11yPressable>
          </View>
        </View>

        {/* Spotify playlists */}
        <View style={{ gap: spacing.md }}>
          <Text style={{ color: t.faint, fontSize: 10, fontFamily: 'Menlo', letterSpacing: 2 }}>
            SPOTIFY PLAYLISTS
          </Text>
          {playlistDecks.length === 0 ? (
            <Text style={{ color: t.faint, fontSize: 12, lineHeight: 18 }}>
              Sync playlists in Settings to train on one directly.
            </Text>
          ) : (
            playlistDecks.map((deck) => {
              const isActive = deck.id === activeId;
              return (
                <A11yPressable
                  key={deck.id}
                  label={`Start playlist ${deck.name}, ${deck.trackCount} tracks`}
                  onPress={() => start(deck)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: spacing.md,
                    borderWidth: 1,
                    borderColor: isActive ? t.accent : t.line,
                    borderRadius: radius.sm,
                    padding: spacing.md,
                  }}
                >
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text
                      numberOfLines={1}
                      style={{ color: t.ink, fontSize: 15, fontWeight: '800', letterSpacing: 0.4 }}
                    >
                      {deck.name}
                      {isActive ? (
                        <Text style={{ color: t.accent, fontSize: 9, fontFamily: 'Menlo', letterSpacing: 1.4 }}>
                          {' '}· ACTIVE
                        </Text>
                      ) : null}
                    </Text>
                    <Text numberOfLines={1} style={{ color: t.muted, fontSize: 10, fontFamily: 'Menlo', letterSpacing: 0.6 }}>
                      {deck.ownerName ? `${deck.ownerName} · ` : ''}{deck.trackCount} TRACKS
                    </Text>
                  </View>
                  <Ionicons name="play-circle-outline" size={26} color={isActive ? t.accent : t.faint} />
                </A11yPressable>
              );
            })
          )}
        </View>

        {/* Saved decks */}
        {decks.length > 0 ? (
          <View style={{ gap: spacing.md }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: t.faint, fontSize: 10, fontFamily: 'Menlo', letterSpacing: 2 }}>
                SAVED DECKS
              </Text>
              {activeId ? (
                <A11yPressable label="Clear active deck" onPress={clearActive}>
                  <Text style={{ color: t.accent, fontSize: 9, fontFamily: 'Menlo', letterSpacing: 1.4 }}>
                    CLEAR ACTIVE
                  </Text>
                </A11yPressable>
              ) : null}
            </View>
            {decks.map((deck) => {
              const isActive = deck.id === activeId;
              return (
                <View
                  key={deck.id}
                  style={{
                    borderWidth: 1,
                    borderColor: isActive ? t.accent : t.line,
                    borderRadius: radius.sm,
                    padding: spacing.md,
                    gap: spacing.sm,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ color: t.ink, fontSize: 16, fontWeight: '800', letterSpacing: 0.4 }}>
                      {deck.name}
                      {isActive ? (
                        <Text style={{ color: t.accent, fontSize: 9, fontFamily: 'Menlo', letterSpacing: 1.4 }}>
                          {' '}· ACTIVE
                        </Text>
                      ) : null}
                    </Text>
                    <A11yPressable label={`Delete deck ${deck.name}`} onPress={() => remove(deck)}>
                      <Ionicons name="trash-outline" size={18} color={t.faint} />
                    </A11yPressable>
                  </View>
                  <Text style={{ color: t.muted, fontSize: 10, fontFamily: 'Menlo', letterSpacing: 0.6 }}>
                    {describeDeck(deck.filter).toUpperCase()} · {deck.defaultMode === 'lyrics' ? 'LYRICS' : 'SONG ID'}
                  </Text>
                  <A11yPressable
                    label={`Start deck ${deck.name}`}
                    onPress={() => start(deck)}
                    style={{
                      backgroundColor: t.panel2,
                      borderRadius: radius.sm,
                      height: target - 8,
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginTop: spacing.xs,
                    }}
                  >
                    <Text style={{ color: t.ink, fontWeight: '700', letterSpacing: 1.6, fontSize: 12 }}>
                      START REVIEW →
                    </Text>
                  </A11yPressable>
                </View>
              );
            })}
          </View>
        ) : null}
      </ScrollView>
    </View>
  );
}
