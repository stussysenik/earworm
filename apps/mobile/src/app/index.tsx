import { useCallback, useState } from 'react';
import { FlatList, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { spacing, radius, target } from '@earworm/ui';
import { A11yPressable } from '@/components/A11yPressable';
import { TrackArtwork } from '@/components/TrackArtwork';
import {
  countDue,
  ensureCards,
  getDailyGoal,
  getDueCards,
  getSegmentStrategy,
  getSetting,
  trackCount,
} from '@/lib/db';
import { computeStreakOf } from '@/lib/streak';
import { useTokens } from '@/theme';

export default function DeckScreen() {
  const t = useTokens();
  const [due, setDue] = useState(0);
  const [upNext, setUpNext] = useState<ReturnType<typeof getDueCards>>([]);
  const [tracks, setTracks] = useState(0);
  const [streak, setStreak] = useState(0);
  const [lastSync, setLastSync] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      const strategy = getSegmentStrategy();
      ensureCards(strategy);
      const now = new Date();
      setDue(countDue(now, strategy));
      setUpNext(getDueCards(now, strategy, 12));
      setTracks(trackCount());
      const stamped = computeStreakOf(getDailyGoal());
      setStreak(stamped.current);
      const sync = getSetting('lastSyncAt');
      setLastSync(sync || null);
    }, []),
  );

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View
        style={{
          paddingHorizontal: spacing.lg,
          paddingTop: 64,
          paddingBottom: spacing.md,
          borderBottomWidth: 1,
          borderBottomColor: t.line,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <Text
          accessibilityRole="header"
          style={{
            color: t.ink,
            fontSize: 30,
            fontWeight: '800',
            letterSpacing: -0.8,
          }}
        >
          ear·<Text style={{ color: t.accent }}>worm</Text>
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
          <A11yPressable
            label="Open library"
            onPress={() => router.push('/library')}
            style={{
              height: target,
              width: target,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="albums-outline" size={24} color={t.muted} />
          </A11yPressable>
          <A11yPressable
            label="Decks"
            onPress={() => router.push('/decks')}
            style={{
              height: target,
              width: target,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="layers-outline" size={24} color={t.muted} />
          </A11yPressable>
          <A11yPressable
            label="Stats"
            onPress={() => router.push('/stats')}
            style={{
              height: target,
              width: target,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="stats-chart-outline" size={24} color={t.muted} />
          </A11yPressable>
          <A11yPressable
            label={`Streak stamp: ${streak} days. Open the stamp card.`}
            onPress={() => router.push('/streak')}
            style={{
              height: target,
              minWidth: target,
              borderRadius: 24,
              borderWidth: 1.5,
              borderStyle: 'dashed',
              borderColor: t.accent,
              paddingHorizontal: spacing.base,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: t.accent, fontWeight: '800', fontSize: 16 }}>{streak}</Text>
          </A11yPressable>
          <A11yPressable
            label="Settings"
            onPress={() => router.push('/settings')}
            style={{
              height: target,
              width: target,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="settings-outline" size={24} color={t.muted} />
          </A11yPressable>
        </View>
      </View>

      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.xl }}>
        <Text
          style={{
            color: t.faint,
            fontSize: 10,
            letterSpacing: 1.6,
            fontFamily: 'Menlo',
          }}
        >
          DUE TODAY
        </Text>
        <Text
          style={{
            color: t.ink,
            fontSize: 88,
            fontWeight: '800',
            letterSpacing: -3,
            marginTop: spacing.xs,
          }}
        >
          {due}
        </Text>
        <Text style={{ color: t.muted, fontSize: 13, marginTop: -spacing.sm }}>
          {tracks} tracks · goal {getDailyGoal()} cards/day
          {lastSync ? ` · synced ${humanAgo(lastSync)}` : ' · demo library'}
        </Text>

        <A11yPressable
          label={due > 0 ? `Start review session, ${due} cards due` : 'Deck clear'}
          onPress={() => router.push('/review')}
          disabled={due === 0}
          style={{
            marginTop: spacing.lg,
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
            {due > 0 ? 'START SESSION' : 'DECK CLEAR'}
          </Text>
        </A11yPressable>
      </View>

      <Text
        style={{
          color: t.faint,
          fontSize: 10,
          letterSpacing: 1.6,
          fontFamily: 'Menlo',
          paddingHorizontal: spacing.lg,
          paddingTop: spacing.xl,
          paddingBottom: spacing.sm,
        }}
      >
        UP NEXT
      </Text>
      <FlatList
        data={upNext}
        keyExtractor={(item) => `${item.track_id}:${item.segment_index}`}
        contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 48 }}
        renderItem={({ item }) => (
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.md,
              paddingVertical: spacing.md,
              borderTopWidth: 1,
              borderTopColor: t.line,
            }}
          >
            <TrackArtwork title={item.title} artworkUrl={item.artwork_url} size={48} />
            <View style={{ flex: 1 }}>
              <Text
                numberOfLines={1}
                style={{ color: t.ink, fontSize: 15, fontWeight: '600' }}
              >
                {item.title}
              </Text>
              <Text numberOfLines={1} style={{ color: t.muted, fontSize: 13 }}>
                {item.artist}
              </Text>
            </View>
            <Text
              style={{
                color: t.faint,
                fontSize: 10,
                fontFamily: 'Menlo',
                letterSpacing: 1,
              }}
            >
              {item.segment_index > 0 ? `SEG ${item.segment_index + 1}` : 'NOW'}
            </Text>
          </View>
        )}
        ListEmptyComponent={
          <Text style={{ color: t.muted, fontSize: 13, paddingTop: spacing.xl }}>
            Nothing due right now. FSRS will surface these songs again when they start
            fading.
          </Text>
        }
      />
    </View>
  );
}

function humanAgo(iso: string): string {
  const minutes = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}
