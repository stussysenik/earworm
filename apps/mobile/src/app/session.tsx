import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { spacing, radius, target } from '@earworm/ui';
import { A11yPressable } from '@/components/A11yPressable';
import { getLyricLineCount, getSnippetSeconds, setSetting } from '@/lib/db';
import {
  buildSessionQueue,
  LYRIC_LINE_OPTIONS,
  ORDER_MODES,
  SNIPPET_OPTIONS,
  readMode,
  readOrder,
  sessionFacts,
  type PromptMode,
} from '@/lib/session';
import {
  getActiveDeck,
  listDecks,
  listPlaylistDecks,
  setActiveDeck,
  type Deck,
  type PlaylistDeck,
} from '@/lib/decks';
import { useTokens } from '@/theme';
import type { OrderMode } from '@earworm/core';

// Setup is the only screen that edits session rules. The review loop reads
// them once at mount and shows them read-only, so a session cannot drift.
export default function SessionScreen() {
  const t = useTokens();
  const [deck, setDeck] = useState<Deck | null>(() => getActiveDeck());
  const [decks, setDecks] = useState<Deck[]>(() => listDecks());
  const [playlists, setPlaylists] = useState<PlaylistDeck[]>(() => listPlaylistDecks());
  const [mode, setMode] = useState<PromptMode>(() => readMode());
  const [order, setOrder] = useState<OrderMode>(() => readOrder());
  const [snippet, setSnippet] = useState(() => getSnippetSeconds());
  const [lines, setLines] = useState(() => getLyricLineCount());

  useFocusEffect(
    useCallback(() => {
      setDeck(getActiveDeck());
      setDecks(listDecks());
      setPlaylists(listPlaylistDecks());
      setMode(readMode());
      setOrder(readOrder());
      setSnippet(getSnippetSeconds());
      setLines(getLyricLineCount());
    }, []),
  );

  const due = useMemo(() => buildSessionQueue(order, 5000).length, [deck, order]);

  const pickMode = (next: PromptMode) => {
    setMode(next);
    setSetting('review.mode', next);
  };
  const pickOrder = (next: OrderMode) => {
    setOrder(next);
    setSetting('review.order', next);
  };
  const pickSnippet = (next: number) => {
    setSnippet(next);
    setSetting('snippetSeconds', String(next));
  };
  const pickLines = (next: number) => {
    setLines(next);
    setSetting('lyrics.lines', String(next));
  };
  // A deck may carry a prompt/order preset; read the persisted values back so
  // the chips never claim something the session would not use.
  const pickDeck = (id: string | null) => {
    setActiveDeck(id);
    setDeck(getActiveDeck());
    setOrder(readOrder());
    setMode(readMode());
  };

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
        <View style={{ flex: 1 }}>
          <Text
            accessibilityRole="header"
            style={{ color: t.ink, fontSize: 22, fontWeight: '800', letterSpacing: -0.5 }}
          >
            Session
          </Text>
          <Text style={{ color: t.faint, fontSize: 9, fontFamily: 'Menlo', letterSpacing: 2 }}>
            RULES LOCK WHEN YOU START
          </Text>
        </View>
        <Text
          style={{
            color: t.accent,
            fontSize: 34,
            fontWeight: '800',
            fontFamily: 'Menlo',
            letterSpacing: -1,
          }}
        >
          {due}
        </Text>
        <Text style={{ color: t.faint, fontSize: 9, fontFamily: 'Menlo', letterSpacing: 1.6 }}>
          DUE
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.xl, paddingBottom: 24 }}>
        <Section label="DECK">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            <Chip
              label="ALL TRACKS"
              selected={!deck}
              onPress={() => pickDeck(null)}
              accessibilityLabel="Use all tracks"
            />
            {decks.map((entry) => (
              <Chip
                key={entry.id}
                label={entry.name.toUpperCase()}
                selected={deck?.id === entry.id}
                onPress={() => pickDeck(entry.id)}
                accessibilityLabel={`Use deck ${entry.name}`}
              />
            ))}
            {playlists.map((entry) => (
              <Chip
                key={entry.id}
                label={entry.name.toUpperCase()}
                selected={deck?.id === entry.id}
                onPress={() => pickDeck(entry.id)}
                accessibilityLabel={`Use playlist ${entry.name}, ${entry.trackCount} tracks`}
              />
            ))}
            <Chip
              label="+ NEW DECK"
              selected={false}
              onPress={() => router.push('/decks')}
              accessibilityLabel="Build a new deck"
            />
          </View>
        </Section>

        <Section label="PROMPT">
          <View style={{ flexDirection: 'row', gap: 6 }}>
            <Chip
              label="SONG ID"
              selected={mode === 'id'}
              onPress={() => pickMode('id')}
              accessibilityLabel="Prompt with the audio only"
            />
            <Chip
              label="LYRICS"
              selected={mode === 'lyrics'}
              onPress={() => pickMode('lyrics')}
              accessibilityLabel="Prompt with a lyric bar"
            />
          </View>
        </Section>

        <Section
          label="LYRIC BAR"
          note={mode === 'lyrics' ? 'LINES SHOWN PER PROMPT' : 'USED WHEN PROMPT IS LYRICS'}
          dim={mode !== 'lyrics'}
        >
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {LYRIC_LINE_OPTIONS.map((count) => (
              <Chip
                key={count}
                label={`${count} ${count === 1 ? 'LINE' : 'LINES'}`}
                selected={lines === count}
                onPress={() => pickLines(count)}
                accessibilityLabel={`Show ${count} lyric lines`}
                dim={mode !== 'lyrics'}
              />
            ))}
          </View>
        </Section>

        <Section label="SNIPPET">
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {SNIPPET_OPTIONS.map((seconds) => (
              <Chip
                key={seconds}
                label={`${seconds}S`}
                selected={snippet === seconds}
                onPress={() => pickSnippet(seconds)}
                accessibilityLabel={`Play ${seconds} seconds per card`}
              />
            ))}
          </View>
        </Section>

        <Section label="ORDER">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {ORDER_MODES.map((value) => (
              <Chip
                key={value}
                label={value.toUpperCase()}
                selected={order === value}
                onPress={() => pickOrder(value)}
                accessibilityLabel={`Order cards by ${value}`}
              />
            ))}
          </View>
        </Section>

        <Text
          style={{
            color: t.faint,
            fontSize: 10,
            fontFamily: 'Menlo',
            letterSpacing: 1.2,
            lineHeight: 17,
          }}
        >
          {sessionFacts(deck, mode, order, snippet, lines)}
        </Text>
      </ScrollView>

      <View
        style={{
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.md,
          paddingBottom: 36,
          borderTopWidth: 1,
          borderTopColor: t.line,
        }}
      >
        <A11yPressable
          label={due > 0 ? `Start session, ${due} cards due` : 'Nothing due in this deck'}
          onPress={() => router.push('/review')}
          disabled={due === 0}
          style={{
            height: 56,
            borderRadius: radius.md,
            backgroundColor: due > 0 ? t.accent : t.panel2,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text
            style={{
              color: due > 0 ? t.onAccent : t.faint,
              fontWeight: '800',
              fontSize: 15,
              letterSpacing: 2,
            }}
          >
            {due > 0 ? `START · ${due} CARD${due === 1 ? '' : 'S'}` : 'NOTHING DUE'}
          </Text>
        </A11yPressable>
      </View>
    </View>
  );
}

function Section({
  label,
  note,
  dim = false,
  children,
}: {
  label: string;
  note?: string;
  dim?: boolean;
  children: ReactNode;
}) {
  const t = useTokens();
  return (
    <View style={{ gap: 8, opacity: dim ? 0.45 : 1 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Text style={{ color: t.faint, fontSize: 10, fontFamily: 'Menlo', letterSpacing: 2 }}>
          {label}
        </Text>
        {note ? (
          <Text style={{ color: t.faint, fontSize: 8, fontFamily: 'Menlo', letterSpacing: 1.2 }}>
            {note}
          </Text>
        ) : null}
      </View>
      {children}
    </View>
  );
}

function Chip({
  label,
  selected,
  onPress,
  accessibilityLabel,
  dim = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  accessibilityLabel: string;
  dim?: boolean;
}) {
  const t = useTokens();
  return (
    <A11yPressable
      label={accessibilityLabel}
      onPress={onPress}
      style={{
        paddingVertical: 8,
        paddingHorizontal: spacing.md,
        borderRadius: radius.sm,
        borderWidth: 1,
        borderColor: selected ? t.accent : t.line,
        backgroundColor: selected ? t.accent : 'transparent',
        opacity: dim && !selected ? 0.7 : 1,
      }}
    >
      <Text
        style={{
          color: selected ? t.onAccent : t.muted,
          fontSize: 11,
          fontFamily: 'Menlo',
          letterSpacing: 1,
        }}
      >
        {label}
      </Text>
    </A11yPressable>
  );
}
