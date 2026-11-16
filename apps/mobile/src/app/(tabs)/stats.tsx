import { useCallback, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { spacing, typeScale } from '@earworm/ui';
import { Hairline, Numeral, Row, TabHeader } from '@/components/ui';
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

type Palette = ReturnType<typeof useTokens>;

function Bar({ t, label, value, max }: { t: Palette; label: string; value: number; max: number }) {
  const pct = max > 0 ? (value / max) * 100 : 0;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 36 }}>
      <Text style={{ color: t.muted, fontSize: typeScale.caption, width: 56 }} numberOfLines={1}>
        {label}
      </Text>
      <View style={{ flex: 1, height: 6, backgroundColor: t.surface2 }}>
        <View style={{ width: `${pct}%`, height: 6, backgroundColor: t.textMuted }} />
      </View>
      <Text style={{ color: t.muted, fontSize: typeScale.caption, width: 30, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
        {value}
      </Text>
    </View>
  );
}

// Stats tune the loop. Every number derives from the review log — nothing is
// stored twice, and no section here repeats the main page.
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
      setDue(countDue(new Date(), strategy));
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
    retention && retention.total > 0
      ? Math.round(((retention.total - retention.failed) / retention.total) * 100)
      : null;
  const coveragePct = tracks > 0 ? Math.round((coverage / tracks) * 100) : 0;
  const maxDecade = Math.max(1, ...decades.map((d) => d.count));
  const maxGenre = Math.max(1, ...genres.map((g) => g.count));

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <TabHeader
        title="stats"
        action={<Text style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 0.7 }}>30 days</Text>}
      />

      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl }}>
        <View style={{ paddingTop: spacing.lg, paddingBottom: spacing.base }}>
          <Numeral value={retentionRate === null ? '—' : `${retentionRate}%`} label="retained · 30 days" />
          <Text style={{ color: t.muted, fontSize: typeScale.body, lineHeight: 21, marginTop: spacing.md }}>
            {due} due · streak {streak} · {coveragePct}% reviewed
          </Text>
        </View>

        <Hairline />
        <Text style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 0.7, marginTop: spacing.lg, marginBottom: spacing.sm }}>
          coverage
        </Text>
        <Bar t={t} label="reviewed" value={coverage} max={tracks} />
        <Text style={{ color: t.faint, fontSize: typeScale.caption, marginTop: spacing.xs }}>
          {tracks.toLocaleString()} tracks in the library
        </Text>

        {decades.length > 0 ? (
          <>
            <Text style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 0.7, marginTop: spacing.lg, marginBottom: spacing.sm }}>
              by decade
            </Text>
            {decades.map(({ decade, count }) => (
              <Bar key={decade} t={t} label={`${decade}s`} value={count} max={maxDecade} />
            ))}
          </>
        ) : null}

        {genres.length > 0 ? (
          <>
            <Text style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 0.7, marginTop: spacing.lg, marginBottom: spacing.sm }}>
              by genre
            </Text>
            {genres.map(({ genre, count }) => (
              <Bar key={genre} t={t} label={genre} value={count} max={maxGenre} />
            ))}
          </>
        ) : null}

        <Text style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 0.7, marginTop: spacing.lg, marginBottom: spacing.sm }}>
          weakest
        </Text>
        {weakest.slice(0, 10).map((row) => (
          <Row
            key={row.track_id}
            title={row.title}
            subtitle={`${row.reps} reps · ${row.lapses} lapses`}
            value={`${row.stability.toFixed(1)}d`}
            chevron
            onPress={() => router.push(`/track/${row.track_id}`)}
          />
        ))}
        <Text style={{ color: t.faint, fontSize: typeScale.caption, lineHeight: 16, marginTop: spacing.lg }}>
          every number comes from the review log.
        </Text>
      </ScrollView>
    </View>
  );
}
