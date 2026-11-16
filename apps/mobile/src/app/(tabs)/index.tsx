import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { spacing, target, typeScale } from '@earworm/ui';
import { Button, Numeral, Row, TabHeader } from '@/components/ui';
import {
  countDue,
  ensureCards,
  getDailyGoal,
  getSegmentStrategy,
  trackCount,
} from '@/lib/db';
import {
  deckSource,
  dueForDeck,
  getActiveDeck,
  listDecks,
  listPlaylistDecks,
  sourceGlyph,
  type Deck,
} from '@/lib/decks';
import { computeStreakOf } from '@/lib/streak';
import { useTokens } from '@/theme';

interface DeckLine {
  id: string;
  name: string;
  source: ReturnType<typeof deckSource>;
  subtitle: string;
  due: number;
  deck: Deck;
}

// Today opens on one number and one verb. The rest are shortcuts into the same
// loop — the old "in rotation" and "weakest" sections duplicated other tabs.
export default function TodayScreen() {
  const t = useTokens();
  const [due, setDue] = useState(0);
  const [tracks, setTracks] = useState(0);
  const [streak, setStreak] = useState(0);
  const [lines, setLines] = useState<DeckLine[]>([]);

  useFocusEffect(
    useCallback(() => {
      const now = new Date();
      const strategy = getSegmentStrategy();
      ensureCards(strategy);
      setDue(countDue(now, strategy));
      setTracks(trackCount());
      setStreak(computeStreakOf(getDailyGoal()).current);

      const active = getActiveDeck();
      const presets: Deck[] = listDecks();
      const playlists = listPlaylistDecks();
      const all: DeckLine[] = [
        ...presets.map((deck) => ({
          id: deck.id,
          name: deck.name,
          source: deckSource(deck.filter),
          subtitle: deck.defaultMode === 'lyrics' ? 'lyrics prompt' : 'song id prompt',
          due: dueForDeck(deck.filter, strategy, now),
          deck,
        })),
        ...playlists.map((deck) => ({
          id: deck.id,
          name: deck.name,
          source: deckSource(deck.filter),
          subtitle: `${deck.trackCount} tracks · spotify`,
          due: dueForDeck(deck.filter, strategy, now),
          deck,
        })),
      ];
      setLines(all.filter((line) => line.id !== active?.id));
    }, []),
  );

  const activeName = getActiveDeck()?.name ?? 'all saved';

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <TabHeader
        title={
          <Text accessibilityRole="header" style={{ color: t.ink, fontSize: typeScale.title, fontWeight: '600', letterSpacing: -0.2 }}>
            ear·<Text style={{ color: t.accent }}>worm</Text>
          </Text>
        }
        action={
          <Button
            title={`${streak} days`}
            variant="quiet"
            onPress={() => router.push('/streak')}
            style={{ minHeight: target, width: undefined }}
          />
        }
      />

      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl }}>
        <View style={{ paddingTop: spacing.lg, paddingBottom: spacing.base }}>
          <Numeral value={due} label="due today" />
          <Text style={{ color: t.muted, fontSize: typeScale.body, lineHeight: 21, marginTop: spacing.md }}>
            {activeName} · {tracks.toLocaleString()} tracks · goal {getDailyGoal()} a day
          </Text>
        </View>

        <View style={{ paddingVertical: spacing.base }}>
          <Button
            title={due > 0 ? 'start session' : 'deck clear'}
            disabled={due === 0}
            onPress={() => router.push('/session')}
          />
        </View>

        {lines.length > 0 ? (
          <>
            <Text style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 0.7, marginTop: spacing.lg, marginBottom: spacing.sm }}>
              your decks
            </Text>
            {lines.map((line) => (
              <Row
                key={line.id}
                glyph={sourceGlyph(line.source)}
                title={line.name}
                subtitle={line.subtitle}
                value={`${line.due} due`}
                chevron
                onPress={() => {
                  router.push('/session');
                }}
              />
            ))}
          </>
        ) : null}

        <Text style={{ color: t.faint, fontSize: typeScale.caption, lineHeight: 16, marginTop: spacing.lg }}>
          one deck is active. the rest are shortcuts into the same loop.
        </Text>
      </ScrollView>
    </View>
  );
}
