import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { spacing, radius, target } from '@earworm/ui';
import { A11yPressable } from '@/components/A11yPressable';
import {
  countDue,
  getDailyGoal,
  getSegmentStrategy,
  retention30d,
  reviewedCardCount,
  trackCount,
  weakestCards,
} from '@/lib/db';
import { decadeFacets } from '@/lib/decks';
import { genreFacets } from '@/lib/genres';
import { computeStreakOf } from '@/lib/streak';
import { useTokens } from '@/theme';

function Bar({ t, label, value, max }: {
  t: ReturnType<typeof useTokens>;
  label: string;
  value: number;
  max: number;
}) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
      <Text style={{ color: t.muted, fontFamily: 'Menlo', fontSize: 10, width: 54 }} numberOfLines={1}>
        {label.toUpperCase()}
      </Text>
      <View style={{ flex: 1, height: 10, backgroundColor: t.panel2, borderRadius: 5 }}>
        <View
          style={{
            width: `${pct}%`,
            height: 10,
            backgroundColor: t.accent,
            borderRadius: 5,
          }}
        />
      </View>
      <Text style={{ color: t.faint, fontFamily: 'Menlo', fontSize: 10, width: 40, textAlign: 'right' }}>
        {value}
      </Text>
    </View>
  );
}

export default function StatsScreen() {
  const t = useTokens();
  const [due, setDue] = useState(0);
  const [coverage, setCoverage] = useState(0);
  const [tracks, setTracks] = useState(0);
  const [streak, setStreak] = useState(0);
  const [retention, setRetention] = useState<{ total: number; failed: number } | null>(null);
  const [decades, setDecades] = useState<Array<{ decade: number; count: number }>>([]);
  const [genres, setGenres] = useState<Array<{ genre: string; count: number }>>([]);
  const [weakest, setWeakest] = useState<ReturnType<typeof weakestCards>>([]);

  useFocusEffect(
    useCallback(() => {
      const strategy = getSegmentStrategy();
      const now = new Date();
      setDue(countDue(now, strategy));
      setTracks(trackCount());
      setCoverage(reviewedCardCount());
      setStreak(computeStreakOf(getDailyGoal()).current);
      setRetention(retention30d());
      setDecades(decadeFacets().slice(0, 8));
      setGenres(genreFacets(8));
      setWeakest(weakestCards(10));
    }, []),
  );

  const retentionRate =
    retention && retention.total > 0 ? Math.round(((retention.total - retention.failed) / retention.total) * 100) : null;
  const coveragePct = tracks > 0 ? Math.round((coverage / tracks) * 100) : 0;
  const maxDecade = Math.max(1, ...decades.map((d) => d.count));
  const maxGenre = Math.max(1, ...genres.map((g) => g.count));

  const stat = (label: string, value: string) => (
    <View
      style={{
        flex: 1,
        borderWidth: 1,
        borderColor: t.line,
        borderRadius: radius.sm,
        paddingVertical: spacing.md,
        alignItems: 'center',
        gap: 2,
      }}
    >
      <Text style={{ color: t.ink, fontSize: 22, fontWeight: '800', fontFamily: 'Menlo' }}>{value}</Text>
      <Text style={{ color: t.faint, fontSize: 8, fontFamily: 'Menlo', letterSpacing: 1.6 }}>{label}</Text>
    </View>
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
            Stats
          </Text>
          <Text style={{ color: t.faint, fontSize: 9, fontFamily: 'Menlo', letterSpacing: 2 }}>
            THE SCIENCE OF YOUR LIBRARY
          </Text>
        </View>
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.xl }}>
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {stat('DUE NOW', String(due))}
          {stat('STREAK', String(streak))}
          {stat('COVERED', `${coveragePct}%`)}
        </View>

        <View style={{ gap: spacing.xs }}>
          <Text style={{ color: t.faint, fontSize: 10, fontFamily: 'Menlo', letterSpacing: 2 }}>RETENTION · 30 DAYS</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: spacing.md }}>
            <Text style={{ color: t.ink, fontSize: 44, fontWeight: '800', fontFamily: 'Menlo', letterSpacing: -1 }}>
              {retentionRate === null ? '—' : `${retentionRate}%`}
            </Text>
            <Text style={{ color: t.muted, fontSize: 10, fontFamily: 'Menlo', letterSpacing: 1 }}>
              {retention ? `${retention.total} GRADES · ${retention.failed} AGAIN` : 'NO GRADES YET'}
            </Text>
          </View>
        </View>

        {decades.length > 0 ? (
          <View style={{ gap: spacing.sm }}>
            <Text style={{ color: t.faint, fontSize: 10, fontFamily: 'Menlo', letterSpacing: 2 }}>
              PER DECADE · {coverage} CARDS REVIEWED
            </Text>
            {decades.map(({ decade, count }) => (
              <Bar key={decade} t={t} label={`${decade}s`} value={count} max={maxDecade} />
            ))}
          </View>
        ) : null}

        {genres.length > 0 ? (
          <View style={{ gap: spacing.sm }}>
            <Text style={{ color: t.faint, fontSize: 10, fontFamily: 'Menlo', letterSpacing: 2 }}>PER GENRE</Text>
            {genres.map(({ genre, count }) => (
              <Bar key={genre} t={t} label={genre} value={count} max={maxGenre} />
            ))}
          </View>
        ) : (
          <Text style={{ color: t.faint, fontSize: 9, fontFamily: 'Menlo', letterSpacing: 1.4 }}>
            SYNC GENRES IN SETTINGS TO UNLOCK GENRE BARS
          </Text>
        )}

        <View style={{ gap: spacing.sm }}>
          <Text style={{ color: t.faint, fontSize: 10, fontFamily: 'Menlo', letterSpacing: 2 }}>
            WEAKEST 10 CARDS · LOWEST STABILITY
          </Text>
          {weakest.map((row, index) => (
            <A11yPressable
              key={row.track_id}
              label={`Review ${row.title}`}
              onPress={() => router.push(`/track/${row.track_id}`)}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: spacing.md,
                borderWidth: 1,
                borderColor: t.line,
                borderRadius: radius.sm,
                padding: spacing.md,
              }}
            >
              <Text style={{ color: t.faint, fontFamily: 'Menlo', fontSize: 11, width: 22 }}>
                {String(index + 1).padStart(2, '0')}
              </Text>
              <Text
                numberOfLines={1}
                style={{ color: t.ink, fontSize: 14, fontWeight: '600', flex: 1 }}
              >
                {row.title}
              </Text>
              <Text style={{ color: t.accent, fontFamily: 'Menlo', fontSize: 10 }}>
                S {row.stability.toFixed(1)}D
              </Text>
              <Text style={{ color: t.faint, fontFamily: 'Menlo', fontSize: 10 }}>
                ·{row.reps}R ·{row.lapses}L
              </Text>
            </A11yPressable>
          ))}
        </View>

        <Text style={{ color: t.faint, fontSize: 8, fontFamily: 'Menlo', letterSpacing: 1.4, textAlign: 'center' }}>
          FSRS · REQUEST_RETENTION 0.9 · FUZZ OFF · STABILITY IN DAYS
        </Text>
      </ScrollView>
    </View>
  );
}
