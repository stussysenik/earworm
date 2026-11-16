import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { spacing, radius, target, typeScale } from '@earworm/ui';
import {
  getDailyGoal,
  getSegmentStrategy,
  countTotalCards,
  countUnavailableTracks,
  trackCount,
  ensureCards,
  setSetting,
  resetAll,
  getSetting,
  genreArtistCount,
} from '@/lib/db';
import { ensureDemoLibrary } from '@/lib/seed';
import {
  AccountMismatchError,
  disconnect,
  getSpotifyAccount,
  isConnected,
  signOutAndErase,
  syncLibrary,
  syncPlaylists,
} from '@/lib/auth';
import { syncArtistGenres } from '@/lib/genres';
import { A11yPressable } from '@/components/A11yPressable';
import { useTheme, useTokens, type ThemeOverride } from '@/theme';
import type { SegmentStrategy } from '@earworm/core';

const CLIENT_ID = process.env.EXPO_PUBLIC_SPOTIFY_CLIENT_ID ?? '';

export default function SettingsScreen() {
  const t = useTokens();
  const { override, setOverride } = useTheme();
  const [strategy, setStrategy] = useState<SegmentStrategy>(() => getSegmentStrategy());
  const [goal, setGoal] = useState(() => getDailyGoal());
  const [libraryCards, setLibraryCards] = useState(() => countTotalCards(getSegmentStrategy()));
  const [tracks, setTracks] = useState(() => trackCount());
  const [account, setAccount] = useState<{ userId: string; displayName: string } | null>(null);
  const [staleCount, setStaleCount] = useState(() => countUnavailableTracks());
  const [connected, setConnected] = useState<boolean | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [genresSyncing, setGenresSyncing] = useState(false);
  const [playlistsSyncing, setPlaylistsSyncing] = useState(false);
  const [playlistsNote, setPlaylistsNote] = useState<string | null>(null);
  const [genreCount, setGenreCount] = useState(0);
  const [genreProgress, setGenreProgress] = useState<{ done: number; total: number } | null>(null);
  const [genresNote, setGenresNote] = useState<string | null>(null);
  const [syncResult, setSyncResult] = useState<string | null>(null);

  useEffect(() => {
    isConnected().then(setConnected);
    getSpotifyAccount().then(setAccount);
    setStaleCount(countUnavailableTracks());
  }, []);

  const pickStrategy = useCallback(
    (next: SegmentStrategy) => {
      if (next === strategy) return;
      Alert.alert(
        'Change segmenting?',
        'Grading history is kept per song. This changes pacing and how many cards your library yields — never scheduling identity.',
        [
          { text: 'Keep current', style: 'cancel' },
          {
            text: 'Switch',
            onPress: () => {
              setSetting('segmentStrategy', next);
              ensureCards(next);
              setStrategy(next);
              setLibraryCards(countTotalCards(next));
            },
          },
        ],
      );
    },
    [strategy],
  );

  const pickGoal = useCallback((next: number) => {
    setSetting('dailyGoal', String(next));
    setGoal(next);
  }, []);

  const applySyncResult = useCallback(async (result: { imported: number; stale: number }) => {
    const { imported, stale } = result;
    setSyncResult(
      `Imported ${imported} saved tracks.` +
        (stale > 0 ? ` ${stale} no longer in the library — marked unavailable.` : ''),
    );
    setTracks(trackCount());
    setStaleCount(countUnavailableTracks());
    setLibraryCards(countTotalCards(getSegmentStrategy()));
    ensureCards(getSegmentStrategy());
    setAccount(await getSpotifyAccount());
    setGenreCount(genreArtistCount());
  }, []);

  const syncNow = useCallback(async () => {
    setSyncing(true);
    setSyncResult(null);
    try {
      await applySyncResult(await syncLibrary(CLIENT_ID));
    } catch (error) {
      if (error instanceof AccountMismatchError) {
        Alert.alert(
          'Different Spotify account',
          'Your local library belongs to another Spotify account. Switching erases its review history on this phone.',
          [
            { text: 'Keep current library', style: 'cancel' },
            {
              text: 'Erase & switch',
              style: 'destructive',
              onPress: () => {
                setSyncing(true);
                syncLibrary(CLIENT_ID, { allowAccountSwitch: true })
                  .then(applySyncResult)
                  .catch((cause: unknown) => {
                    setSyncResult(cause instanceof Error ? cause.message : 'Sync failed.');
                  })
                  .finally(() => setSyncing(false));
              },
            },
          ],
        );
      } else {
        setSyncResult(error instanceof Error ? error.message : 'Sync failed.');
      }
    } finally {
      setSyncing(false);
    }
  }, [applySyncResult]);

  const syncGenres = useCallback(async () => {
    setGenresSyncing(true);
    setGenresNote(null);
    try {
      const { artists } = await syncArtistGenres(CLIENT_ID, (doneIds, totalIds) =>
        setGenreProgress({ done: doneIds, total: totalIds }),
      );
      setGenresNote(`${artists} artists · genres cached on this device. Re-sync your library first if new tracks show no artists.`);
      setGenreCount(genreArtistCount());
    } catch (error) {
      setGenresNote(error instanceof Error ? error.message : 'Genre sync failed.');
    } finally {
      setGenresSyncing(false);
      setGenreProgress(null);
    }
  }, []);

  // A token granted before the playlist scope existed gets a 403 here — the
  // message says reconnect rather than reporting an empty playlist list.
  const syncPlaylistsNow = useCallback(async () => {
    setPlaylistsSyncing(true);
    setPlaylistsNote(null);
    try {
      const { playlists, tracks } = await syncPlaylists(CLIENT_ID);
      setPlaylistsNote(`${playlists} playlist${playlists === 1 ? '' : 's'} · ${tracks} tracks ready as decks.`);
      setTracks(trackCount());
      setLibraryCards(countTotalCards(getSegmentStrategy()));
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Playlist sync failed.';
      setPlaylistsNote(
        /403/.test(message)
          ? 'Reconnect Spotify — playlists need the new playlist-read-private scope.'
          : message,
      );
    } finally {
      setPlaylistsSyncing(false);
    }
  }, []);

  const disconnectSpotify = useCallback(() => {
    Alert.alert(
      'Disconnect Spotify?',
      'Your local library and review history stay on this device. You can reconnect any time.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disconnect',
          style: 'destructive',
          onPress: () => {
            disconnect().then(() => setConnected(false));
          },
        },
      ],
    );
  }, []);

  const signOutAndEraseData = useCallback(() => {
    Alert.alert(
      'Sign out and erase?',
      'Disconnects Spotify and erases the library cache, review history, FSRS state, and audio matches on this phone. Cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign out & erase',
          style: 'destructive',
          onPress: () => {
            signOutAndErase().then(() => {
              ensureDemoLibrary();
              setConnected(false);
              setAccount(null);
              setStaleCount(0);
              setTracks(trackCount());
              setLibraryCards(countTotalCards(getSegmentStrategy()));
              setStrategy(getSegmentStrategy());
              setGoal(getDailyGoal());
            });
          },
        },
      ],
    );
  }, []);

  const resetLocalData = useCallback(() => {
    Alert.alert(
      'Reset local data?',
      'Erases the library cache, FSRS history, review log, and audio matches on this device. Spotify sign-in stays.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: () => {
            resetAll();
            ensureDemoLibrary();
            setStrategy(getSegmentStrategy());
            setGoal(getDailyGoal());
            setTracks(trackCount());
            setLibraryCards(countTotalCards(getSegmentStrategy()));
          },
        },
      ],
    );
  }, []);

  const appearanceOptions: Array<[ThemeOverride, string]> = [
    ['system', 'System'],
    ['sleeve', 'Sleeve (light)'],
    ['stage', 'Stage (dark)'],
  ];

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: t.bg }}
      contentContainerStyle={{ paddingBottom: 48 }}
    >
      <View
        style={{
          paddingHorizontal: spacing.lg,
          paddingTop: 64,
          paddingBottom: spacing.md,
          borderBottomWidth: 1,
          borderBottomColor: t.line,
          flexDirection: 'row',
          alignItems: 'center',
        }}
      >
        <A11yPressable
          label="Back to deck"
          onPress={() => router.back()}
          style={{ height: target, width: target, alignItems: 'center', justifyContent: 'center', marginLeft: -spacing.md }}
        >
          <Ionicons name="chevron-back" size={26} color={t.muted} />
        </A11yPressable>
        <Text style={{ color: t.ink, fontSize: 22, fontWeight: '800', letterSpacing: -0.5 }}>
          SETTINGS
        </Text>
      </View>

      <Section title="REVIEW">
        <Text style={{ color: t.muted, fontSize: 13, marginBottom: spacing.sm }}>
          {tracks} tracks · {libraryCards} cards at current pacing
        </Text>
        <ChoiceRow
          label="One per song"
          detail="One 15s snippet near the middle — stable, focused"
          selected={strategy === 'one-per-song'}
          onPress={() => pickStrategy('one-per-song')}
        />
        <ChoiceRow
          label="All segments"
          detail="Every non-overlapping 15s slice of each track"
          selected={strategy === 'all-segments'}
          onPress={() => pickStrategy('all-segments')}
        />
      </Section>

      <Section title="NAVIGATION">
        <A11yPressable
          label="Arrange tabs"
          onPress={() => router.push('/arrange')}
          style={{ minHeight: target, justifyContent: 'center' }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: t.ink, fontSize: 15 }}>arrange tabs</Text>
            <Text style={{ color: t.faint, fontSize: 15 }}>›</Text>
          </View>
        </A11yPressable>
      </Section>

      <Section title="DAILY GOAL">
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {[10, 20, 40].map((value) => {
            const active = goal === value;
            return (
              <A11yPressable
                key={value}
                label={`Set daily goal to ${value} cards`}
                onPress={() => pickGoal(value)}
                style={{
                  flex: 1,
                  height: target,
                  borderRadius: radius.md,
                  borderWidth: active ? 2 : 1,
                  borderColor: active ? t.accent : t.line,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ color: active ? t.accent : t.ink, fontWeight: '700' }}>
                  {value} / day
                </Text>
              </A11yPressable>
            );
          })}
        </View>
      </Section>

      <Section title="APPEARANCE">
        {appearanceOptions.map(([value, label]) => (
          <ChoiceRow
            key={value}
            label={label}
            selected={override === value}
            onPress={() => setOverride(value)}
          />
        ))}
      </Section>

      <Section title="SPOTIFY">
        {connected === null ? (
          <ActivityIndicator />
        ) : connected ? (
          <>
            <Text style={{ color: t.muted, fontSize: 13 }}>
              Connected as{' '}
              {account?.displayName ||
                (account?.userId ? `${account.userId.slice(0, 8)}…` : 'your account')}
              {' · '}user-library-read · playlist-read-private
            </Text>
            <Text style={{ color: t.faint, fontSize: typeScale.caption, marginTop: 4, marginBottom: spacing.md }}>
              Last synced: {formatSync(getSetting('lastSyncAt'))}
              {' · '}
              {staleCount === 0
                ? 'everything still in your library'
                : `${staleCount} track${staleCount === 1 ? '' : 's'} no longer in Spotify (kept — history intact)`}
            </Text>
            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
              <A11yPressable
                label="Sync saved tracks now"
                onPress={syncNow}
                disabled={syncing || !CLIENT_ID}
                style={{
                  flex: 1,
                  height: target,
                  borderRadius: radius.md,
                  backgroundColor: t.accent,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {syncing ? (
                  <ActivityIndicator color={t.onAccent} />
                ) : (
                  <Text style={{ color: t.onAccent, fontWeight: '700' }}>Sync now</Text>
                )}
              </A11yPressable>
              <A11yPressable
                label="Fetch artist genres from Spotify"
                onPress={syncGenres}
                disabled={genresSyncing || !CLIENT_ID}
                style={{
                  height: target,
                  paddingHorizontal: spacing.lg,
                  borderRadius: radius.md,
                  borderWidth: 1,
                  borderColor: t.line,
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: spacing.sm,
                  opacity: genresSyncing ? 0.7 : 1,
                }}
              >
                {genresSyncing && genreProgress ? (
                  <Text style={{ color: t.muted, fontSize: 11 }}>
                    GENRES {genreProgress.done}/{genreProgress.total}
                  </Text>
                ) : (
                  <Text style={{ color: t.ink, fontWeight: '600' }}>
                    Sync genres · {genreCount} cached
                  </Text>
                )}
              </A11yPressable>
              {genresNote ? (
                <Text style={{ color: t.faint, fontSize: typeScale.caption, marginTop: 4 }}>{genresNote}</Text>
              ) : null}
              <A11yPressable
                label="Sync Spotify playlists"
                onPress={syncPlaylistsNow}
                disabled={playlistsSyncing || !CLIENT_ID}
                style={{
                  height: target,
                  borderRadius: radius.md,
                  borderWidth: 1,
                  borderColor: t.line,
                  alignItems: 'center',
                  justifyContent: 'center',
                  opacity: playlistsSyncing ? 0.7 : 1,
                }}
              >
                {playlistsSyncing ? (
                  <ActivityIndicator color={t.ink} />
                ) : (
                  <Text style={{ color: t.ink, fontWeight: '600' }}>Sync playlists</Text>
                )}
              </A11yPressable>
              {playlistsNote ? (
                <Text style={{ color: t.faint, fontSize: typeScale.caption, marginTop: 4 }}>{playlistsNote}</Text>
              ) : null}
              <A11yPressable
                label="Disconnect Spotify"
                onPress={disconnectSpotify}
                style={{
                  height: target,
                  paddingHorizontal: spacing.lg,
                  borderRadius: radius.md,
                  borderWidth: 1,
                  borderColor: t.line,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ color: t.again, fontWeight: '600' }}>Disconnect</Text>
              </A11yPressable>
            </View>
            {syncResult && (
              <Text style={{ color: t.muted, fontSize: typeScale.caption, marginTop: spacing.sm }}>
                {syncResult}
              </Text>
            )}
          </>
        ) : (
          <>
            <Text style={{ color: t.muted, fontSize: 13 }}>
              Not connected — running on the demo library.
            </Text>
            <A11yPressable
              label="Connect Spotify"
              onPress={() => router.push('/login')}
              style={{
                marginTop: spacing.md,
                height: target,
                borderRadius: radius.md,
                borderWidth: 1.5,
                borderColor: t.accent,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text style={{ color: t.accent, fontWeight: '700' }}>Connect Spotify →</Text>
            </A11yPressable>
          </>
        )}
      </Section>

      <Section title="DATA">
        <A11yPressable
          label="Reset local data"
          onPress={resetLocalData}
          style={{
            height: target,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: t.again,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: t.again, fontWeight: '600' }}>Reset local data (keeps sign-in)</Text>
        </A11yPressable>
        <A11yPressable
          label="Sign out and erase local data"
          onPress={signOutAndEraseData}
          style={{
            marginTop: spacing.md,
            height: target,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: t.again,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: t.again, fontWeight: '700' }}>Sign out & erase</Text>
        </A11yPressable>
      </Section>

      <Text
        style={{
          color: t.faint,
          fontSize: typeScale.caption,
          lineHeight: 17,
          paddingHorizontal: spacing.lg,
          marginTop: spacing.xl,
        }}
      >
        Snippets stream at study time — nothing is downloaded or rehosted. Review history
        stays on this device; there is no account, analytics, or telemetry.{'\n\n'}
        ear·worm 0.1.0 · personal build
      </Text>
    </ScrollView>
  );
}

function formatSync(iso: string): string {
  if (!iso) return 'never';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'never';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const t = useTokens();
  return (
    <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.xl }}>
      <Text
        style={{
          color: t.faint,
                    fontSize: typeScale.caption,
          letterSpacing: 1.6,
          marginBottom: spacing.sm,
        }}
      >
        {title}
      </Text>
      {children}
    </View>
  );
}

function ChoiceRow({
  label,
  detail,
  selected,
  onPress,
}: {
  label: string;
  detail?: string;
  selected: boolean;
  onPress: () => void;
}) {
  const t = useTokens();
  return (
    <A11yPressable
      label={detail ? `${label}. ${detail}` : label}
      onPress={onPress}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingVertical: spacing.md,
        borderTopWidth: 1,
        borderTopColor: t.line,
      }}
    >
      <View
        accessible={false}
        style={{
          width: 22,
          height: 22,
          borderRadius: 11,
          borderWidth: 2,
          borderColor: selected ? t.accent : t.faint,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {selected && (
          <View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: t.accent }} />
        )}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ color: t.ink, fontSize: 15, fontWeight: '600' }}>{label}</Text>
        {detail && (
          <Text style={{ color: t.muted, fontSize: typeScale.caption, marginTop: 2 }}>{detail}</Text>
        )}
      </View>
    </A11yPressable>
  );
}
