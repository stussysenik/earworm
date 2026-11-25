import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Linking, ScrollView, Text, View } from 'react-native';
import { router, usePreventRemove } from 'expo-router';
import {
  getPlayback,
  pausePlayback,
  playSource,
  resumePlayback,
  seekPlayback,
  stopPlayback,
  usePlayback,
} from '@/lib/player';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { spacing, radius, target, typeScale } from '@earworm/ui';
import {
  deletePreview,
  flagAudioMatch,
  flagPreview,
  getAudioIdentity,
  getLyricLineCount,
  getSegmentStrategy,
  getSnippetSeconds,
  parseCardPayload,
  recordReview,
  setLyricsOffset,
  type DueRow,
  type EnrichmentRow,
} from '@/lib/db';
import { pickSyncedBlock, previewSchedule, type Grade } from '@earworm/core';
import { A11yPressable } from '@/components/A11yPressable';
import { MysteryArtwork, TrackArtwork } from '@/components/TrackArtwork';
import { Waveform } from '@/components/Waveform';
import { PREVIEW_SECONDS, resolveAudio, type AudioResolution } from '@/lib/audio';
import { ensureEnrichment } from '@/lib/enrichment';
import { stableHash } from '@/lib/hash';
import { getDemoAudioUri } from '@/lib/demoAudio';
import { getActiveDeck, type Deck } from '@/lib/decks';
import {
  buildSessionQueue,
  readMode,
  readOrder,
  sessionFacts,
  type PromptMode,
} from '@/lib/session';
import { useTokens } from '@/theme';
import { formatDate, formatDuration, releaseYear } from '@/lib/format';
import { promptRung, SESSION_LIMIT, type OrderMode } from '@earworm/core';

type Phase = 'listen' | 'revealed';

interface SessionConfig {
  deck: Deck | null;
  mode: PromptMode;
  order: OrderMode;
  snippet: number;
  lines: number;
}

const RUNGS = [
  { key: 'synced', label: 'synced', why: 'timed line at audio time' },
  { key: 'plain', label: 'plain', why: 'static line, no clock' },
  { key: 'song', label: 'song id', why: 'silence, the fallback' },
] as const;

const GRADES: Array<{ grade: Grade; label: string }> = [
  { grade: 'again', label: 'AGAIN' },
  { grade: 'hard', label: 'HARD' },
  { grade: 'good', label: 'GOOD' },
  { grade: 'easy', label: 'EASY' },
];

// The loop is the locked half of the app: every rule below is read once, at
// mount, from what /session wrote. Nothing on this screen edits them.
function readConfig(): SessionConfig {
  return {
    deck: getActiveDeck(),
    mode: readMode(),
    order: readOrder(),
    snippet: getSnippetSeconds(),
    lines: getLyricLineCount(),
  };
}

export default function ReviewScreen() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const [config] = useState<SessionConfig>(readConfig);
  const [queue] = useState<DueRow[]>(() => buildSessionQueue(config.order, SESSION_LIMIT));

  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('listen');
  const [playing, setPlaying] = useState(true);
  const [done, setDone] = useState(0);
  const [audio, setAudio] = useState<AudioResolution | null>(null);
  const [demoUri, setDemoUri] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);
  const [flagged, setFlagged] = useState(false);
  const [enrichment, setEnrichment] = useState<EnrichmentRow | null>(null);
  const [lyricStatus, setLyricStatus] = useState<'loading' | 'ready' | 'miss'>('loading');
  const [offsetMs, setOffsetMs] = useState(0);
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [readOpen, setReadOpen] = useState(false);

  const playback = usePlayback();
  const uri = previewUrl ?? demoUri;
  const current = queue[index] ?? null;
  // A source swap (demo → preview) must restart from the window start; a
  // pause/resume must not. The ref is the only thing that knows the difference.
  const sourceRef = useRef<string | null>(null);

  const snippetOffsetSec = useMemo(() => {
    if (!current) return 0;
    const windowSec = Math.max(1, PREVIEW_SECONDS - config.snippet);
    return stableHash(`${current.track_id}:${current.segment_index}`) % windowSec;
  }, [current, config.snippet]);

  // Fresh card: stop the previous sound immediately, clear every per-card
  // surface, then resolve audio and lyrics in parallel.
  useEffect(() => {
    setPhase('listen');
    setPlaying(true);
    setAudio(null);
    setDemoUri(null);
    setPreviewUrl(null);
    setPreviewFailed(false);
    setFlagged(false);
    setEnrichment(null);
    setLyricStatus('loading');
    setOffsetMs(0);
    setLyricsOpen(false);
    setReadOpen(false);
    stopPlayback();
    if (!current) return;
    let cancelled = false;
    resolveAudio(current.track_id, current.title, current.artist, current.duration_ms)
      .then((resolved) => {
        if (cancelled) return;
        setAudio(resolved);
        if (resolved.source === 'preview' && resolved.previewUrl) setPreviewUrl(resolved.previewUrl);
        // A real song never gets a generated stand-in: there is nothing to
        // load, so leave uri null and let the unavailable state speak.
        if (resolved.source === 'demo') {
          getDemoAudioUri(`${current.track_id}:${current.segment_index}`)
            .then((next) => {
              if (!cancelled) setDemoUri(next);
            })
            .catch(() => undefined);
        }
      })
      .catch(() => undefined);
    ensureEnrichment({
      trackId: current.track_id,
      title: current.title,
      artist: current.artist,
      album: current.album,
      durationMs: current.duration_ms,
    })
      .then((row) => {
        if (cancelled) return;
        setEnrichment(row);
        setOffsetMs(Math.max(0, row?.offset_ms ?? 0));
        // Synced lines are the only usable prompt; plain text cannot be
        // timed to the audio and must never be dressed up as a bar.
        setLyricStatus(row && row.instrumental !== 1 && row.lyrics_synced ? 'ready' : 'miss');
      })
      .catch(() => {
        if (!cancelled) setLyricStatus('miss');
      });
    return () => {
      cancelled = true;
    };
  }, [current?.track_id, current?.segment_index]);

  // Start / resume / swap. Pausing keeps the position; resuming continues it.
  useEffect(() => {
    if (!uri) return;
    if (!playing) {
      pausePlayback();
      return;
    }
    if (sourceRef.current !== uri) {
      sourceRef.current = uri;
      playSource(uri, snippetOffsetSec);
      return;
    }
    if (playback.isLoaded && playback.uri === uri) {
      resumePlayback();
      return;
    }
    // Paused before the file finished loading: there is no position to keep,
    // so fall back to the top of this card's window.
    playSource(uri, snippetOffsetSec);
  }, [playing, uri, snippetOffsetSec, playback.isLoaded, playback.uri]);

  // The window ends when the audio says so — never on a wall clock that was
  // already running while the file was still loading.
  useEffect(() => {
    if (!playing || !uri) return;
    if (playback.uri !== uri || !playback.isLoaded) return;
    if (playback.currentTime >= snippetOffsetSec + config.snippet - 0.05) {
      pausePlayback();
      setPlaying(false);
    }
  }, [
    playing,
    uri,
    playback.uri,
    playback.isLoaded,
    playback.currentTime,
    snippetOffsetSec,
    config.snippet,
  ]);

  // A preview that errors is dead for this device: drop the cached row so the
  // next attempt re-resolves. Real songs then report no audio, demo cards
  // keep their tone.
  useEffect(() => {
    if (!playback.error || !previewUrl || !current) return;
    deletePreview(current.track_id);
    const fallback = getAudioIdentity(current.track_id)?.source === 'demo' ? 'demo' : 'unavailable';
    setPreviewFailed(true);
    setPreviewUrl(null);
    setAudio((prev) => (prev ? { ...prev, source: fallback, previewUrl: null } : prev));
  }, [playback.error, previewUrl, current?.track_id]);

  useEffect(() => () => stopPlayback(), []);

  // Graded cards are saved, but a stray back tap should not silently abandon
  // the rest of the queue. Once the queue is finished there is nothing left to
  // protect, so the done screen navigates freely.
  usePreventRemove(done > 0 && current !== null, ({ repeat }) => {
    Alert.alert(
      'End session?',
      `${done} graded card${done === 1 ? '' : 's'} saved. The rest stay due.`,
      [
        { text: 'Keep going', style: 'cancel' },
        { text: 'End session', style: 'destructive', onPress: repeat },
      ],
    );
  });

  const grade = useCallback(
    (value: Grade) => {
      if (!current || phase !== 'revealed') return;
      recordReview({
        trackId: current.track_id,
        segmentIndex: current.segment_index,
        grade: value,
        audioSource:
          audio?.source === 'preview' && !flagged
            ? 'preview'
            : audio?.source === 'unavailable'
              ? 'unavailable'
              : 'demo',
        strategy: getSegmentStrategy(),
        now: new Date(),
      });
      setDone((n) => n + 1);
      setIndex((i) => i + 1);
    },
    [current, phase, audio, flagged],
  );

  const songPositionMs = playback.currentTime * 1000 + offsetMs;
  const syncedPrompt = useMemo(() => {
    if (
      config.mode !== 'lyrics' ||
      audio?.source !== 'preview' ||
      !previewUrl ||
      !playback.isLoaded ||
      playback.uri !== uri ||
      !enrichment?.lyrics_synced
    ) {
      return null;
    }
    return pickSyncedBlock(enrichment.lyrics_synced, songPositionMs, config.lines);
  }, [
    config.mode,
    config.lines,
    audio?.source,
    previewUrl,
    playback.isLoaded,
    playback.uri,
    uri,
    enrichment?.lyrics_synced,
    songPositionMs,
  ]);

  const promptLines = syncedPrompt ? syncedPrompt.split('\n') : [];

  if (!current) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: t.bg,
          alignItems: 'center',
          justifyContent: 'center',
          padding: spacing.lg,
        }}
      >
        <Text style={{ color: t.accent, fontSize: 64 }}>●</Text>
        <Text
          style={{
            color: t.ink,
            fontSize: 30,
            fontWeight: '800',
            marginTop: spacing.md,
            textAlign: 'center',
          }}
        >
          {done > 0 ? 'Day stamped.' : 'Deck clear.'}
        </Text>
        <Text style={{ color: t.muted, fontSize: 14, marginTop: spacing.sm, textAlign: 'center' }}>
          {done > 0
            ? `${done} card${done === 1 ? '' : 's'} graded this session.`
            : 'Nothing due right now.'}
        </Text>
        <A11yPressable
          label="See the stamp card"
          onPress={() => router.replace('/streak')}
          style={{
            marginTop: spacing.xl,
            height: 56,
            paddingHorizontal: spacing.xl,
            borderRadius: radius.md,
            backgroundColor: t.accent,
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: t.onAccent, fontWeight: '800', letterSpacing: 2 }}>
            STAMPS
          </Text>
        </A11yPressable>
        <A11yPressable
          label="Back to the deck"
          onPress={() => router.replace('/')}
          style={{ marginTop: spacing.sm, height: target, justifyContent: 'center' }}
        >
          <Text style={{ color: t.muted, fontWeight: '600' }}>Back to deck</Text>
        </A11yPressable>
      </View>
    );
  }

  const card = parseCardPayload(current.payload);
  const previews = previewSchedule(card, new Date());
  const elapsedMs = Math.max(
    0,
    Math.min(
      playback.uri === uri && playback.isLoaded
        ? Math.round((playback.currentTime - snippetOffsetSec) * 1000)
        : 0,
      config.snippet * 1000,
    ),
  );
  const progress = elapsedMs / (config.snippet * 1000);
  const remaining = Math.max(0, Math.ceil(config.snippet - elapsedMs / 1000));
  const windowEnd = snippetOffsetSec + config.snippet;
  const synced = Boolean(syncedPrompt) && !previewFailed;
  const rung = promptRung({
    mode: config.mode,
    syncedReady: synced,
    plainAvailable: Boolean(enrichment?.lyrics_plain),
  });

  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (elapsedMs >= config.snippet * 1000 - 200) seekPlayback(snippetOffsetSec);
    setPlaying(true);
  };

  const nudgeOffset = (deltaMs: number) => {
    const next = Math.max(0, offsetMs + deltaMs);
    setOffsetMs(next);
    setLyricsOffset(current.track_id, next);
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View
        style={{
          paddingHorizontal: spacing.lg,
          paddingTop: insets.top + spacing.md,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottomWidth: 1,
          borderBottomColor: t.line,
          paddingBottom: spacing.sm,
        }}
      >
        <A11yPressable
          label="End session and go back"
          onPress={() => router.back()}
          style={{ height: target, width: target, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="close" size={26} color={t.muted} />
        </A11yPressable>
        <Text
          style={{
            color: t.faint,
                        fontSize: typeScale.caption,
            letterSpacing: 1.6,
          }}
        >
          CARD {index + 1}/{queue.length} · {done} GRADED
        </Text>
        <A11yPressable
          label="Report wrong song audio"
          onPress={() => {
            flagAudioMatch(current.track_id);
            flagPreview(current.track_id);
            const fallback = getAudioIdentity(current.track_id)?.source === 'demo' ? 'demo' : 'unavailable';
            setFlagged(true);
            setPreviewUrl(null);
            setAudio((prev) =>
              prev
                ? { ...prev, previewUrl: null, source: fallback, flagged: true }
                : {
                    previewUrl: null,
                    previewDurationSec: 0,
                    flagged: true,
                    source: fallback,
                    openUrl: audio?.openUrl ?? null,
                  },
            );
            Alert.alert(
              'Noted',
              fallback === 'demo'
                ? 'Preview blocked on this device. You will hear the demo tone.'
                : 'Preview blocked on this device. No audio will play for this song.',
            );
          }}
          style={{ height: target, minWidth: target, justifyContent: 'center' }}
        >
          <Text style={{ color: t.faint, fontSize: typeScale.caption, textDecorationLine: 'underline' }}>
            wrong song?
          </Text>
        </A11yPressable>
      </View>

      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.sm }}>
        <Text
          numberOfLines={1}
          style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 0.3, lineHeight: 18, textAlign: 'center' }}
        >
          {sessionFacts(config.deck, config.mode, config.order, config.snippet, config.lines)}
        </Text>
      </View>

      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.md, flex: 1 }}>
        <View style={{ alignItems: 'center' }}>
          {phase === 'listen' && config.mode === 'lyrics' && promptLines.length > 0 ? (
            <View style={{ alignItems: 'center', paddingHorizontal: spacing.sm }}>
              <Text
                style={{
                  color: t.faint,
                  fontSize: typeScale.caption,
                                    letterSpacing: 2.4,
                }}
              >
                {synced ? 'BAR IN SYNC · AUDIO' : 'NAME THE SONG FROM THE BAR'}
              </Text>
              <View style={{ width: '100%', marginTop: spacing.md }}>
                {RUNGS.map((item, rungIndex) => (
                  <View
                    key={item.key}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      minHeight: 44,
                      borderTopWidth: 1,
                      borderTopColor: t.line,
                      borderLeftWidth: rung === item.key ? 2 : 0,
                      borderLeftColor: t.accent,
                      paddingLeft: rung === item.key ? 8 : 0,
                      opacity: rung === item.key ? 1 : 0.5,
                    }}
                  >
                    <Text style={{ width: 20, color: t.faint, fontSize: 11 }}>{rungIndex + 1}</Text>
                    <Text
                      style={{
                        flex: 1,
                        color: rung === item.key ? t.ink : t.muted,
                        fontSize: 13,
                        fontWeight: rung === item.key ? '500' : '400',
                      }}
                    >
                      {item.label}
                    </Text>
                    <Text style={{ color: t.faint, fontSize: typeScale.caption, maxWidth: 130, textAlign: 'right' }}>
                      {item.why}
                    </Text>
                  </View>
                ))}
              </View>
              <View style={{ marginTop: spacing.md, gap: 2 }}>
                {promptLines.map((line, index) => (
                  <Text
                    key={`${index}:${line}`}
                    style={{
                      color: synced && index > 0 ? t.muted : t.ink,
                      fontSize: 19,
                      lineHeight: 30,
                      fontWeight: synced && index === 0 ? '800' : '600',
                      textAlign: 'center',
                    }}
                  >
                    {line}
                  </Text>
                ))}
              </View>
              <Text
                style={{
                  color: t.faint,
                  fontSize: 8,
                                    letterSpacing: 2,
                  marginTop: spacing.md,
                }}
              >
                {synced ? 'SYNCED · LRCLIB' : 'CACHED LYRICS · LRCLIB'}
              </Text>
              {synced ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: spacing.sm }}>
                  <Text style={{ color: t.faint, fontSize: 8, letterSpacing: 1.2 }}>
                    SYNC
                  </Text>
                  <Chip label="−5s" onPress={() => nudgeOffset(-5000)} />
                  <Chip label="−1s" onPress={() => nudgeOffset(-1000)} />
                  <Text
                    style={{
                      color: t.muted,
                      fontSize: typeScale.caption,
                                            minWidth: 38,
                      textAlign: 'center',
                    }}
                  >
                    +{(offsetMs / 1000).toFixed(1)}s
                  </Text>
                  <Chip label="+1s" onPress={() => nudgeOffset(1000)} />
                  <Chip label="+5s" onPress={() => nudgeOffset(5000)} />
                </View>
              ) : null}
            </View>
          ) : phase === 'listen' ? (
            <MysteryArtwork size={120} />
          ) : (
            <TrackArtwork title={current.title} artworkUrl={current.artwork_url} size={208} />
          )}
          <Text
            accessibilityLiveRegion="polite"
            numberOfLines={1}
            style={{
              color: t.ink,
              fontSize: phase === 'listen' ? 15 : 22,
              fontWeight: '700',
              marginTop: spacing.md,
              textAlign: 'center',
            }}
          >
            {phase === 'listen' ? 'Unknown track' : current.title}
          </Text>
          {phase === 'listen' && config.mode === 'lyrics' && promptLines.length === 0 ? (
            <Text style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 1.6, marginTop: 6 }}>
              {lyricStatus === 'loading'
                ? 'SYNCED LYRICS · LOADING'
                : 'SYNCED LYRICS UNAVAILABLE · SONG ID'}
            </Text>
          ) : null}
          {phase === 'listen' ? (
            <A11yPressable
              label={readOpen ? 'Hide the full lyrics' : 'Read the full lyrics'}
              onPress={() => setReadOpen((value) => !value)}
              style={{
                marginTop: spacing.sm,
                paddingVertical: 5,
                paddingHorizontal: spacing.md,
                borderRadius: radius.sm,
                borderWidth: 1,
                borderColor: readOpen ? t.accent : t.line,
              }}
            >
              <Text
                style={{
                  color: readOpen ? t.accent : t.faint,
                  fontSize: typeScale.caption,
                                    letterSpacing: 1.4,
                }}
              >
                {readOpen ? 'HIDE LYRICS' : 'READ LYRICS'}
              </Text>
            </A11yPressable>
          ) : null}
          {phase === 'listen' && readOpen ? (
            <View style={{ maxHeight: 146, width: '100%', marginTop: spacing.md }}>
              <ScrollView keyboardShouldPersistTaps="handled">
                <Text style={{ color: t.muted, fontSize: typeScale.caption, lineHeight: 19 }}>
                  {enrichment?.lyrics_plain
                    ? enrichment.lyrics_plain
                    : lyricStatus === 'loading'
                      ? 'Loading lyrics…'
                      : 'Not in LRCLIB.'}
                </Text>
              </ScrollView>
            </View>
          ) : null}
          {phase === 'revealed' && (
            <>
              <Text style={{ color: t.muted, fontSize: 15, marginTop: 4 }}>
                {current.artist}
              </Text>
              {current.album ? (
                <>
                  <Text style={{ color: t.faint, fontSize: 13, marginTop: 2 }}>{current.album}</Text>
                  <Text
                    style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 1.4, marginTop: 6 }}
                  >
                    {formatDuration(current.duration_ms)}
                    {releaseYear(current.release_date) ? ` · ${releaseYear(current.release_date)}` : ''}
                    {' · ADDED '}
                    {formatDate(current.added_at)}
                  </Text>
                  <Text
                    style={{ color: t.faint, fontSize: 8, letterSpacing: 1.2, marginTop: 6 }}
                  >
                    STABILITY {card.stability.toFixed(1)}D · DIFFICULTY {card.difficulty.toFixed(1)} · REPS {card.reps} · LAPSES {card.lapses} · DUE {formatDate(card.due)}
                  </Text>
                </>
              ) : null}
              <A11yPressable
                label="Toggle lyrics and credits"
                onPress={() => setLyricsOpen((value) => !value)}
                style={{
                  marginTop: spacing.sm,
                  paddingVertical: 5,
                  paddingHorizontal: spacing.md,
                  borderRadius: radius.sm,
                  borderWidth: 1,
                  borderColor: t.line,
                }}
              >
                <Text style={{ color: t.muted, fontSize: typeScale.caption, letterSpacing: 1.4 }}>
                  {lyricsOpen ? 'HIDE LYRICS' : 'SHOW LYRICS'}
                </Text>
              </A11yPressable>
              {lyricsOpen ? (
                <ScrollView
                  keyboardShouldPersistTaps="handled"
                  style={{ maxHeight: 260, alignSelf: 'stretch', marginTop: spacing.sm }}
                >
                  {enrichment?.instrumental === 1 ? (
                    <Text style={{ color: t.muted, fontSize: 13 }}>Instrumental — no lyrics.</Text>
                  ) : enrichment?.lyrics_plain ? (
                    <Text style={{ color: t.ink, fontSize: 13, lineHeight: 21 }}>
                      {enrichment.lyrics_plain}
                    </Text>
                  ) : (
                    <Text style={{ color: t.faint, fontSize: 12 }}>
                      {enrichment ? 'Not in LRCLIB.' : 'Looking up lyrics…'}
                    </Text>
                  )}
                  {enrichment?.release_date ? (
                    <Text style={{ color: t.faint, fontSize: typeScale.caption, marginTop: spacing.sm }}>
                      RELEASED · {enrichment.release_date}
                    </Text>
                  ) : null}
                  {enrichment?.writers ? (
                    <Text style={{ color: t.faint, fontSize: typeScale.caption, marginTop: 4 }}>
                      WRITTEN BY · {enrichment.writers}
                    </Text>
                  ) : null}
                  {enrichment?.producers ? (
                    <Text style={{ color: t.faint, fontSize: typeScale.caption, marginTop: 4 }}>
                      PRODUCED BY · {enrichment.producers}
                    </Text>
                  ) : null}
                  {enrichment?.genius_id ? (
                    <A11yPressable
                      label="Open this song on Genius"
                      onPress={() => Linking.openURL(`https://genius.com/songs/${enrichment.genius_id}`)}
                      style={{ marginTop: spacing.sm, marginBottom: spacing.md }}
                    >
                      <Text style={{ color: t.accent, fontWeight: '700', fontSize: typeScale.caption, letterSpacing: 1 }}>
                        OPEN ON GENIUS →
                      </Text>
                    </A11yPressable>
                  ) : null}
                </ScrollView>
              ) : null}
            </>
          )}
          {/* {audio?.source === 'demo' && !flagged && !audio?.flagged ? (
            <Text
              style={{
                color: t.faint,
                fontSize: typeScale.caption,
                letterSpacing: 1.5,
                                marginTop: 6,
              }}
            >
              DEMO TONE
            </Text>
          ) : null} */}
          {audio?.source === 'unavailable' ? (
            <View style={{ alignItems: 'center', marginTop: spacing.sm }}>
              <Text
                style={{
                  color: t.hard,
                  fontSize: typeScale.caption,
                  letterSpacing: 1.5,
                                  }}
              >
                REAL AUDIO UNAVAILABLE
              </Text>
              {audio.openUrl ? (
                <A11yPressable
                  label="Open this song in Spotify"
                  onPress={() => {
                    if (audio.openUrl) void Linking.openURL(audio.openUrl);
                  }}
                  style={{ marginTop: spacing.xs, padding: spacing.xs }}
                >
                  <Text
                    style={{
                      color: t.accent,
                      fontSize: typeScale.caption,
                      letterSpacing: 1.4,
                                          }}
                  >
                    OPEN IN SPOTIFY →
                  </Text>
                </A11yPressable>
              ) : null}
            </View>
          ) : null}
          {flagged || audio?.flagged ? (
            <Text
              style={{
                color: t.faint,
                fontSize: typeScale.caption,
                letterSpacing: 1.5,
                                marginTop: 6,
              }}
            >
              {audio?.source === 'demo' ? 'PREVIEW BLOCKED · DEMO' : 'PREVIEW BLOCKED'}
            </Text>
          ) : null}
          {previewFailed ? (
            <Text
              style={{
                color: t.again,
                fontSize: typeScale.caption,
                letterSpacing: 1.2,
                                marginTop: 4,
              }}
            >
              {audio?.source === 'demo'
                ? 'PREVIEW FAILED · DEMO FOR THIS CARD'
                : 'PREVIEW FAILED · NO AUDIO FOR THIS CARD'}
            </Text>
          ) : null}
          {playback.error && !previewUrl ? (
            <Text
              style={{
                color: t.again,
                fontSize: typeScale.caption,
                letterSpacing: 1.2,
                                marginTop: 4,
              }}
            >
              AUDIO ERROR · {playback.error}
            </Text>
          ) : null}
        </View>

        <View style={{ marginTop: spacing.lg }}>
          <Waveform
            seed={`${current.track_id}:${current.segment_index}`}
            progress={progress}
            height={96}
            onSeek={(fraction) => {
              // Fraction of the window, not of the whole 30s — the listen
              // stays inside the snippet this card is allowed to hear.
              seekPlayback(snippetOffsetSec + fraction * config.snippet);
              if (!playing) setPlaying(true);
            }}
          />
        </View>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: spacing.lg,
            marginTop: spacing.sm,
          }}
        >
          <A11yPressable
            label={playing ? 'Pause snippet' : `Play snippet, ${config.snippet} seconds`}
            onPress={togglePlay}
            disabled={!uri}
            style={{
              width: 64,
              height: 64,
              borderRadius: 32,
              borderWidth: 1.5,
              borderColor: uri ? t.accent : t.line,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: uri ? 1 : 0.5,
            }}
          >
            <Ionicons name={playing ? 'pause' : 'play'} size={28} color={uri ? t.accent : t.faint} />
          </A11yPressable>
          <A11yPressable
            label="Replay from the start of the window"
            onPress={() => {
              if (!uri) return;
              playSource(uri, snippetOffsetSec, true);
              setPlaying(true);
            }}
            disabled={!uri}
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              borderWidth: 1,
              borderColor: t.line,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: uri ? 1 : 0.5,
            }}
          >
            <Ionicons name="refresh" size={18} color={uri ? t.muted : t.faint} />
          </A11yPressable>
          <Text
            accessibilityLabel={`${remaining} seconds remaining`}
            style={{
              color: t.ink,
              fontSize: 44,
              fontWeight: '800',
                            minWidth: 64,
              textAlign: 'center',
            }}
          >
            0:{String(remaining).padStart(2, '0')}
          </Text>
        </View>
        {/* <Text
          style={{
            color: t.faint,
            fontSize: 8,
                        letterSpacing: 1.2,
            textAlign: 'center',
            marginTop: 2,
          }}
        >
          WINDOW {clock(snippetOffsetSec)} → {clock(windowEnd)} OF {clock(PREVIEW_SECONDS)}
        </Text> */}
      </View>

      <View
        style={{
          paddingHorizontal: spacing.lg,
          paddingBottom: 36,
          borderTopWidth: 1,
          borderTopColor: t.line,
          paddingTop: spacing.md,
        }}
      >
        {phase === 'listen' ? (
          <A11yPressable
            label="Reveal the song"
            onPress={() => setPhase('revealed')}
            style={{
              height: 56,
              borderRadius: radius.md,
              borderWidth: 1.5,
              borderColor: t.ink,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: t.ink, fontWeight: '800', letterSpacing: 2 }}>
              SHOW WHAT IT IS
            </Text>
          </A11yPressable>
        ) : (
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            {GRADES.map(({ grade: g, label }) => (
              <A11yPressable
                key={g}
                label={`Grade ${label}, next review ${previews[g].display}`}
                onPress={() => grade(g)}
                style={{
                  flex: 1,
                  height: 72,
                  borderRadius: radius.md,
                  backgroundColor: t.panel,
                  borderWidth: g === 'good' ? 0 : 1,
                  borderColor: t.line,
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                }}
              >
                <Text
                  style={{
                    color:
                      g === 'again' ? t.again : g === 'hard' ? t.hard : g === 'good' ? t.good : t.easy,
                    fontWeight: '800',
                    fontSize: typeScale.caption,
                    letterSpacing: 1.5,
                  }}
                >
                  {label}
                </Text>
                <Text style={{ color: t.muted, fontSize: 12 }}>
                  {previews[g].display}
                </Text>
              </A11yPressable>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

function Chip({ label, onPress }: { label: string; onPress: () => void }) {
  const t = useTokens();
  return (
    <A11yPressable
      label={label}
      onPress={onPress}
      style={{
        paddingVertical: 3,
        paddingHorizontal: 6,
        borderRadius: radius.sm,
        borderWidth: 1,
        borderColor: t.line,
      }}
    >
      <Text style={{ color: t.muted, fontSize: typeScale.caption, letterSpacing: 0.6 }}>
        {label}
      </Text>
    </A11yPressable>
  );
}

function clock(seconds: number): string {
  const value = Math.max(0, Math.round(seconds));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
}
