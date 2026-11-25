import { useCallback, useMemo, useState } from 'react';
import { Alert, ScrollView, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { spacing, target, typeScale } from '@earworm/ui';
import { A11yPressable } from '@/components/A11yPressable';
import { Button, Numeral, Row, Segments, TabHeader } from '@/components/ui';
import {
  autoDeckName,
  countDeckMatches,
  createDeck,
  deckSource,
  decadeFacets,
  describeDeck,
  dueForDeck,
  getActiveDeckId,
  listDecks,
  listPlaylistDecks,
  removeDeck,
  setActiveDeck,
  sourceGlyph,
  updateDeck,
  type Deck,
  type DeckSource,
} from '@/lib/decks';
import { getSegmentStrategy } from '@/lib/db';
import { genreFacets, type GenreFacet } from '@/lib/genres';
import { readMode, readOrder } from '@/lib/session';
import { useTokens } from '@/theme';

interface DeckRowData {
  id: string;
  name: string;
  source: DeckSource;
  subtitle: string;
  value: string;
  deck: Deck;
  removable: boolean;
}

const SOURCE_FILTERS = ['all', 'filter', 'playlist', 'weak'] as const;

// One model, three sources. A source is derived from the filter shape, so a
// playlist deck is never a second type and weak spots are never a screen.
export default function DecksScreen() {
  const t = useTokens();
  const [decks, setDecks] = useState<Deck[]>([]);
  const [playlists, setPlaylists] = useState<Deck[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [source, setSource] = useState<string>('all');
  const [builderOpen, setBuilderOpen] = useState(false);

  const [name, setName] = useState('');
  const [decade, setDecade] = useState<number | null>(null);
  const [genre, setGenre] = useState<string | null>(null);
  const [artist, setArtist] = useState('');
  const [album, setAlbum] = useState('');
  const [releaseFrom, setReleaseFrom] = useState('');
  const [releaseTo, setReleaseTo] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [weak, setWeak] = useState(false);
  const [decades, setDecades] = useState<Array<{ decade: number; count: number }>>([]);
  const [genres, setGenres] = useState<GenreFacet[]>([]);

  useFocusEffect(
    useCallback(() => {
      setDecks(listDecks());
      setPlaylists(listPlaylistDecks());
      setActiveId(getActiveDeckId());
      setDecades(decadeFacets().slice(0, 6));
      setGenres(genreFacets(8));
    }, []),
  );

  const filter = useMemo(
    () => ({
      decade: decade ?? undefined,
      genre: genre ?? undefined,
      artist: artist.trim() ? artist.trim() : undefined,
      album: album.trim() ? album.trim() : undefined,
      releaseFrom: releaseFrom.trim() ? Number(releaseFrom) : undefined,
      releaseTo: releaseTo.trim() ? Number(releaseTo) : undefined,
      weak: weak ? true : undefined,
    }),
    [decade, genre, artist, album, releaseFrom, releaseTo, weak],
  );
  const matchCount = useMemo(() => countDeckMatches(filter), [filter]);
  const dueCount = useMemo(() => dueForDeck(filter, getSegmentStrategy()), [filter]);
  const hasFilter = Boolean(
    decade || genre || artist.trim() || album.trim() || releaseFrom.trim() || releaseTo.trim() || weak,
  );

  const resetBuilder = () => {
    setName('');
    setDecade(null);
    setGenre(null);
    setArtist('');
    setAlbum('');
    setReleaseFrom('');
    setReleaseTo('');
    setEditingId(null);
    setWeak(false);
  };

  const startEditing = (deck: Deck) => {
    setName(deck.name);
    setDecade(deck.filter.decade ?? null);
    setGenre(deck.filter.genre ?? null);
    setArtist(deck.filter.artist ?? '');
    setAlbum(deck.filter.album ?? '');
    setReleaseFrom(deck.filter.releaseFrom ? String(deck.filter.releaseFrom) : '');
    setReleaseTo(deck.filter.releaseTo ? String(deck.filter.releaseTo) : '');
    setWeak(Boolean(deck.filter.weak));
    setEditingId(deck.id);
    setBuilderOpen(true);
  };

  const save = useCallback(() => {
    if (!hasFilter || matchCount === 0) return;
    const input = {
      name: name.trim() || autoDeckName(filter),
      filter,
      orderMode: readOrder(),
      defaultMode: readMode(),
    };
    const deck = editingId
      ? updateDeck(editingId, input) ?? createDeck(input)
      : createDeck(input);
    resetBuilder();
    setDecks(listDecks());
    setActiveDeck(deck.id);
    setBuilderOpen(false);
    router.push('/session');
  }, [hasFilter, matchCount, name, filter, editingId]);

  const start = useCallback((deck: Deck) => {
    setActiveDeck(deck.id);
    router.push('/session');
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

  const strategy = getSegmentStrategy();
  const all: DeckRowData[] = [
    ...decks.map((deck) => ({
      id: deck.id,
      name: deck.name,
      source: deckSource(deck.filter),
      subtitle: describeDeck(deck.filter),
      value: `${dueForDeck(deck.filter, strategy)} due`,
      deck,
      removable: true,
    })),
    ...playlists.map((deck) => ({
      id: deck.id,
      name: deck.name,
      source: deckSource(deck.filter),
      subtitle: 'spotify playlist',
      value: `${dueForDeck(deck.filter, strategy)} due`,
      deck,
      removable: false,
    })),
  ];
  const rows = source === 'all' ? all : all.filter((row) => row.source === source);

  const chip = (selected: boolean) => ({
    minHeight: target,
    paddingHorizontal: spacing.md,
    borderBottomWidth: selected ? 2 : 0,
    borderBottomColor: t.accent,
  });

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <TabHeader
        title="decks"
        action={
          <Button
            title={builderOpen ? 'close' : '+ new'}
            variant="quiet"
            onPress={() => setBuilderOpen((open) => !open)}
          />
        }
      />

      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl }}>
        <View style={{ paddingTop: spacing.lg, paddingBottom: spacing.base }}>
          <Numeral value={all.length} label="decks" />
          <Text style={{ color: t.muted, fontSize: typeScale.body, lineHeight: 21, marginTop: spacing.md }}>
            saved filters over one library
          </Text>
        </View>

        {builderOpen ? (
          <View style={{ paddingTop: spacing.base }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              <A11yPressable label="weak spots" onPress={() => setWeak((value) => !value)} style={chip(weak)}>
                <Text style={{ color: weak ? t.accent : t.muted, fontSize: typeScale.caption, letterSpacing: 0.7 }}>
                  weak spots
                </Text>
              </A11yPressable>
            </View>

            {decades.length > 0 ? (
              <>
                <Text style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 0.7, marginTop: spacing.lg, marginBottom: spacing.sm }}>
                  decade
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  {decades.map(({ decade: d, count }) => (
                    <A11yPressable
                      key={d}
                      label={`${d}s, ${count} tracks`}
                      onPress={() => setDecade(decade === d ? null : d)}
                      style={chip(decade === d)}
                    >
                      <Text style={{ color: decade === d ? t.accent : t.muted, fontSize: typeScale.caption, letterSpacing: 0.7 }}>
                        {d}s · {count}
                      </Text>
                    </A11yPressable>
                  ))}
                </View>
              </>
            ) : null}

            {genres.length > 0 ? (
              <>
                <Text style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 0.7, marginTop: spacing.lg, marginBottom: spacing.sm }}>
                  genre
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  {genres.map(({ genre: g, count }) => (
                    <A11yPressable
                      key={g}
                      label={`${g}, ${count} tracks`}
                      onPress={() => setGenre(genre === g ? null : g)}
                      style={chip(genre === g)}
                    >
                      <Text style={{ color: genre === g ? t.accent : t.muted, fontSize: typeScale.caption, letterSpacing: 0.7 }}>
                        {g} · {count}
                      </Text>
                    </A11yPressable>
                  ))}
                </View>
              </>
            ) : null}

            <TextInput
              value={name}
              onChangeText={setName}
              placeholder={`name — ${autoDeckName(filter)}`}
              placeholderTextColor={t.faint}
              style={{ color: t.ink, borderBottomWidth: 1, borderBottomColor: t.line, height: target, fontSize: typeScale.body, marginTop: spacing.lg }}
            />
            <TextInput
              value={artist}
              onChangeText={setArtist}
              placeholder="Artist — substring"
              placeholderTextColor={t.faint}
              autoCapitalize="none"
              autoCorrect={false}
              style={{ color: t.ink, borderBottomWidth: 1, borderBottomColor: t.line, height: target, fontSize: typeScale.body }}
            />
            <TextInput
              value={album}
              onChangeText={setAlbum}
              placeholder="Album — substring"
              placeholderTextColor={t.faint}
              autoCapitalize="none"
              autoCorrect={false}
              style={{ color: t.ink, borderBottomWidth: 1, borderBottomColor: t.line, height: target, fontSize: typeScale.body }}
            />
            <View style={{ flexDirection: 'row', gap: spacing.base }}>
              <TextInput
                value={releaseFrom}
                onChangeText={setReleaseFrom}
                placeholder="From year"
                placeholderTextColor={t.faint}
                keyboardType="numeric"
                style={{ flex: 1, color: t.ink, borderBottomWidth: 1, borderBottomColor: t.line, height: target, fontSize: typeScale.body }}
              />
              <TextInput
                value={releaseTo}
                onChangeText={setReleaseTo}
                placeholder="To year"
                placeholderTextColor={t.faint}
                keyboardType="numeric"
                style={{ flex: 1, color: t.ink, borderBottomWidth: 1, borderBottomColor: t.line, height: target, fontSize: typeScale.body }}
              />
            </View>

            <Text style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 0.7, marginTop: spacing.base, marginBottom: spacing.base }}>
              {!hasFilter
                ? 'Pick a filter'
                : matchCount === 0
                  ? 'No tracks match'
                  : `${matchCount} tracks match · ${dueCount} due now`}
            </Text>
            <Button
              title={editingId ? 'Save deck' : 'Create deck'}
              disabled={!hasFilter || matchCount === 0}
              onPress={save}
            />
          </View>
        ) : (
          <>
            <Segments options={SOURCE_FILTERS} value={source} onChange={setSource} />
            <Text style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 0.7, marginTop: spacing.lg, marginBottom: spacing.sm }}>
              in rotation
            </Text>
            {rows.length === 0 ? (
              <Text style={{ color: t.muted, fontSize: typeScale.body, lineHeight: 21 }}>
                no {source} decks yet. sync playlists in settings to train on one directly.
              </Text>
            ) : (
              rows.map((row) => (
                <View key={row.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <Row
                      glyph={sourceGlyph(row.source)}
                      title={row.name}
                      subtitle={row.id === activeId ? `${row.subtitle} · active` : row.subtitle}
                      value={row.value}
                      chevron
                      onPress={() => start(row.deck)}
                    />
                  </View>
                  {row.removable ? (
                    <>
                      <A11yPressable label={`Edit ${row.name}`} onPress={() => startEditing(row.deck)} style={{ width: target, height: target, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name="pencil-outline" size={18} color={t.faint} />
                      </A11yPressable>
                      <A11yPressable label={`Delete ${row.name}`} onPress={() => remove(row.deck)} style={{ width: target, height: target, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name="trash-outline" size={18} color={t.faint} />
                      </A11yPressable>
                    </>
                  ) : null}
                </View>
              ))
            )}
            <View style={{ marginTop: spacing.lg }}>
              <Row
                glyph="D"
                title="Duel"
                subtitle="Two players, one library"
                chevron
                onPress={() => router.push('/duel')}
              />
            </View>
            <Text style={{ color: t.faint, fontSize: typeScale.caption, lineHeight: 16, marginTop: spacing.lg }}>
              A deck is a saved filter, never a copy.
            </Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}
