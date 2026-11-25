import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing, target, typeScale } from '@earworm/ui';
import { parseNumericChoice } from '@earworm/core';
import { A11yPressable } from '@/components/A11yPressable';
import { Button, Numeral, Row, Segments } from '@/components/ui';
import { getLyricLineCount, getSnippetSeconds, setSetting } from '@/lib/db';
import {
  buildSessionQueue,
  LYRIC_LINE_OPTIONS,
  ORDER_MODES,
  readSegment,
  SEGMENT_OPTIONS,
  SNIPPET_OPTIONS,
  readMode,
  readOrder,
  sessionFacts,
  type PromptMode,
} from '@/lib/session';
import {
  deckSource,
  getActiveDeck,
  listDecks,
  listPlaylistDecks,
  setActiveDeck,
  sourceGlyph,
  type Deck,
  type PlaylistDeck,
} from '@/lib/decks';
import { useTokens } from '@/theme';
import type { OrderMode } from '@earworm/core';

// Setup is the only screen that edits session rules. The review loop reads them
// once at mount and shows them read-only, so a session cannot drift.
export default function SessionScreen() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const [deck, setDeck] = useState<Deck | null>(() => getActiveDeck());
  const [decks, setDecks] = useState<Deck[]>(() => listDecks());
  const [playlists, setPlaylists] = useState<PlaylistDeck[]>(() => listPlaylistDecks());
  const [mode, setMode] = useState<PromptMode>(() => readMode());
  const [order, setOrder] = useState<OrderMode>(() => readOrder());
  const [snippet, setSnippet] = useState(() => getSnippetSeconds());
  const [lines, setLines] = useState(() => getLyricLineCount());
  const [segment, setSegment] = useState(() => SEGMENT_OPTIONS[(readSegment() ?? -1) + 1]);
  const [queueVersion, setQueueVersion] = useState(0);

  useFocusEffect(
    useCallback(() => {
      setDeck(getActiveDeck());
      setDecks(listDecks());
      setPlaylists(listPlaylistDecks());
      setMode(readMode());
      setOrder(readOrder());
      setSnippet(getSnippetSeconds());
      setLines(getLyricLineCount());
      setSegment(SEGMENT_OPTIONS[(readSegment() ?? -1) + 1]);
      setQueueVersion((version) => version + 1);
    }, []),
  );

  // buildSessionQueue reads deck/segment from settings; queueVersion forces a
  // recompute when those settings change from this screen.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const due = useMemo(() => buildSessionQueue(order).length, [order, queueVersion]);

  const pickMode = (next: string) => {
    const value = next as PromptMode;
    setMode(value);
    setSetting('review.mode', value);
  };
  const pickOrder = (next: string) => {
    const value = next as OrderMode;
    setOrder(value);
    setSetting('review.order', value);
  };
  const pickSnippet = (next: string) => {
    const value = parseNumericChoice(next);
    if (value === null) return;
    setSnippet(value);
    setSetting('snippetSeconds', String(value));
  };
  const pickLines = (next: string) => {
    const value = parseNumericChoice(next);
    if (value === null) return;
    setLines(value);
    setSetting('lyrics.lines', String(value));
  };
  const pickSegment = (next: string) => {
    const index = SEGMENT_OPTIONS.indexOf(next as (typeof SEGMENT_OPTIONS)[number]);
    setSegment(SEGMENT_OPTIONS[index] ?? 'All');
    setSetting('review.segment', index <= 0 ? 'all' : String(index - 1));
    setQueueVersion((version) => version + 1);
  };
  const pickDeck = (id: string | null) => {
    setActiveDeck(id);
    setDeck(getActiveDeck());
    setOrder(readOrder());
    setMode(readMode());
    setQueueVersion((version) => version + 1);
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View style={{ minHeight: 52 + insets.top, paddingTop: insets.top, paddingHorizontal: spacing.lg, borderBottomWidth: 1, borderBottomColor: t.line, flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
        <A11yPressable label="Back" onPress={() => router.back()} style={{ width: target, height: target, justifyContent: 'center' }}>
          <Ionicons name="chevron-back" size={20} color={t.ink} />
        </A11yPressable>
        <Text accessibilityRole="header" style={{ flex: 1, color: t.ink, fontSize: typeScale.title, fontWeight: '600', letterSpacing: -0.2 }}>
          session
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl }}>
        <View style={{ paddingTop: spacing.lg, paddingBottom: spacing.base }}>
          <Numeral value={due} label="cards in this session" />
          <Text style={{ color: t.muted, fontSize: typeScale.body, lineHeight: 21, marginTop: spacing.md }}>
            setup owns every rule. the loop only obeys.
          </Text>
        </View>

        <Section label="deck">
          <Row
            glyph={deck ? sourceGlyph(deckSource(deck.filter)) : 'F'}
            title={deck?.name ?? 'all tracks'}
            subtitle="tap a deck below to change it"
          />
          <Row title="all tracks" value={deck ? undefined : 'active'} onPress={() => pickDeck(null)} chevron={!deck} />
          {decks.map((entry) => (
            <Row
              key={entry.id}
              glyph={sourceGlyph(deckSource(entry.filter))}
              title={entry.name}
              value={deck?.id === entry.id ? 'active' : undefined}
              onPress={() => pickDeck(entry.id)}
            />
          ))}
          {playlists.map((entry) => (
            <Row
              key={entry.id}
              glyph="P"
              title={entry.name}
              subtitle={`${entry.trackCount} tracks`}
              value={deck?.id === entry.id ? 'active' : undefined}
              onPress={() => pickDeck(entry.id)}
            />
          ))}
          <Row title="new deck" onPress={() => router.push('/decks')} chevron />
        </Section>

        <Section label="prompt">
          <Segments options={['Song id', 'Lyrics']} value={mode === 'id' ? 'Song id' : 'Lyrics'} onChange={(value) => pickMode(value.toLowerCase())} />
        </Section>

        <Section label="segment" note="which part of each song to study">
          <Segments options={SEGMENT_OPTIONS} value={segment} onChange={pickSegment} />
        </Section>

        <Section label="lyric bar" note={mode === 'lyrics' ? 'lines per prompt' : 'used when prompt is lyrics'} dim={mode !== 'lyrics'}>
          <Segments
            options={LYRIC_LINE_OPTIONS.map((count) => `${count} ${count === 1 ? 'line' : 'lines'}`)}
            value={`${lines} ${lines === 1 ? 'line' : 'lines'}`}
            onChange={pickLines}
          />
        </Section>

        <Section label="snippet">
          <Segments options={SNIPPET_OPTIONS.map((seconds) => `${seconds}s`)} value={`${snippet}s`} onChange={pickSnippet} />
        </Section>

        <Section label="order">
          <Segments options={ORDER_MODES} value={order} onChange={pickOrder} />
        </Section>

        <Text style={{ color: t.faint, fontSize: typeScale.caption, lineHeight: 16, marginTop: spacing.lg }}>
          {sessionFacts(deck, mode, order, snippet, lines)}
        </Text>
      </ScrollView>

      <View style={{ paddingHorizontal: spacing.lg, paddingVertical: spacing.base, borderTopWidth: 1, borderTopColor: t.line }}>
        <Button
          title={due > 0 ? `start · ${due} cards` : 'nothing due'}
          disabled={due === 0}
          onPress={() => router.push('/review')}
        />
      </View>
    </View>
  );
}

function Section({ label, note, dim = false, children }: { label: string; note?: string; dim?: boolean; children: ReactNode }) {
  const t = useTokens();
  return (
    <View style={{ marginTop: spacing.lg, opacity: dim ? 0.45 : 1 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: spacing.sm }}>
        <Text style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 0.7 }}>{label}</Text>
        {note ? <Text style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 0.3 }}>{note}</Text> : null}
      </View>
      {children}
    </View>
  );
}
