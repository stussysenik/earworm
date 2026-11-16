import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Linking, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { playSource, seekPlayback, stopPlayback, usePlayback } from '@/lib/player';
import { Ionicons } from '@expo/vector-icons';
import { spacing, radius, target } from '@earworm/ui';
import {
  parseCardPayload,
  recordReview,
  getDueCards,
  getSegmentStrategy,
  getSetting,
  setSetting,
  getSnippetSeconds,
  flagAudioMatch,
  type DueRow,
} from '@/lib/db';
import { pickPromptLine, previewSchedule, type Grade } from '@earworm/core';
import { getActiveDeck, type Deck } from '@/lib/decks';
import { trackMatchesGenre } from '@/lib/genres';
import { A11yPressable } from '@/components/A11yPressable';
import { MysteryArtwork, TrackArtwork } from '@/components/TrackArtwork';
import { Waveform } from '@/components/Waveform';
import { PREVIEW_SECONDS, resolveAudio, type AudioResolution } from '@/lib/audio';
import { ensureEnrichment } from '@/lib/enrichment';
import { type EnrichmentRow } from '@/lib/db';
import { stableHash } from '@/lib/hash';
import { getDemoAudioUri } from '@/lib/demoAudio';
import { useTokens } from '@/theme';
import { formatDate, formatDuration, releaseYear } from '@/lib/format';

type Phase = 'listen' | 'revealed';

const GRADES: Array<{ grade: Grade; label: string }> = [
  { grade: 'again', label: 'AGAIN' },
  { grade: 'hard', label: 'HARD' },
  { grade: 'good', label: 'GOOD' },
  { grade: 'easy', label: 'EASY' },
];

const ORDER_MODES = ['due', 'random', 'hardest', 'newest'] as const;

type OrderSetting = (typeof ORDER_MODES)[number];

function orderFromSetting(value: string | undefined): OrderSetting {
  return (ORDER_MODES as readonly string[]).includes(value ?? '')
    ? (value as OrderSetting)
    : 'due';
}

// Queue construction reads the persisted order + active deck from meta —
// mount-time state; every session remounts /review.
function buildQueue(order: OrderSetting): DueRow[] {
  const deck = getActiveDeck();
  const filter = deck?.filter ?? null;
  const genre = filter?.genre;
  return getDueCards(new Date(), getSegmentStrategy(), 100, {
    order,
    filter,
    genreMatch: genre ? (ids: string[]) => trackMatchesGenre(ids, genre) : undefined,
  });
}

export default function ReviewScreen() {
  const t = useTokens();
  const strategy = useMemo(() => getSegmentStrategy(), []);
  const snippetSeconds = useMemo(() => getSnippetSeconds(), []);

  const [order, setOrder] = useState<OrderSetting>(() =>
    orderFromSetting(getSetting('review.order', 'due')),
  );
  const [activeDeck, setActiveDeck] = useState<Deck | null>(() => getActiveDeck());
  const [queue, setQueue] = useState<DueRow[]>(() =>
    buildQueue(orderFromSetting(getSetting('review.order', 'due'))),
  );
  const [index, setIndex] = useState(0);
  const [phase, setPhase] = useState<Phase>('listen');
  const [playing, setPlaying] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [audio, setAudio] = useState<AudioResolution | null>(null);
  const [done, setDone] = useState(0);
  const [flagged, setFlagged] = useState(false);
  const [demoUri, setDemoUri] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const uri = previewUrl ?? demoUri;
  const playback = usePlayback();
  const started = useRef(false);
  // The demo usually arrives first and the preview swaps in later — the
  // swap must restart playback from the window, like a fresh card.
  const currentUri = useRef<string | null>(null);
  const [enrichment, setEnrichment] = useState<EnrichmentRow | null>(null);
  const [lyricsOpen, setLyricsOpen] = useState(false);
  // Listen-phase lyrics peek: available in both modes, default closed.
  const [readOpen, setReadOpen] = useState(false);
  const [mode, setMode] = useState<'id' | 'lyrics'>(() =>
    getSetting('review.mode', 'id') === 'lyrics' ? 'lyrics' : 'id',
  );
  const [lyricStatus, setLyricStatus] = useState<'loading' | 'ready' | 'miss'>('loading');
  const [promptLine, setPromptLine] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const current = queue[index] ?? null;

  // Fresh card payload per step of the queue (FSRS history is per song).
  useEffect(() => {
    setPhase('listen');
    setPlaying(true);
    setElapsedMs(0);
    setAudio(null);
    setFlagged(false);
    setDemoUri(null);
    if (!current) return;
    setPreviewUrl(null);
    setEnrichment(null);
    setLyricsOpen(false);
    setReadOpen(false);
    setLyricStatus('loading');
    setPromptLine(null);
    let cancelled = false;
    resolveAudio(current.track_id, current.title, current.artist, current.duration_ms).then(
      (resolved) => {
        if (cancelled) return;
        setAudio(resolved);
        if (resolved.source === 'preview' && resolved.previewUrl) setPreviewUrl(resolved.previewUrl);
      },
    );
    getDemoAudioUri(`${current.track_id}:${current.segment_index}`).then((uri) => {
      if (!cancelled) setDemoUri(uri);
    });
    ensureEnrichment({
      trackId: current.track_id,
      title: current.title,
      artist: current.artist,
      album: current.album,
      durationMs: current.duration_ms,
    }).then((row) => {
      if (cancelled) return;
      setEnrichment(row);
      if (row?.lyrics_plain && row.instrumental !== 1) {
        setPromptLine(pickPromptLine(row.lyrics_plain, `${current.track_id}:${current.segment_index}`));
        setLyricStatus('ready');
      } else {
        setLyricStatus('miss');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [current?.track_id, current?.segment_index]);


  const cycleOrder = useCallback(() => {
    setOrder((value) => {
      const next = ORDER_MODES[(ORDER_MODES.indexOf(value) + 1) % ORDER_MODES.length];
      setSetting('review.order', next);
      setQueue(buildQueue(next));
      setActiveDeck(getActiveDeck());
      setIndex(0);
      setPhase('listen');
      setPlaying(false);
      setElapsedMs(0);
      setDone(0);
      setFlagged(false);
      return next;
    });
  }, []);

  const toggleMode = useCallback(() => {
    setMode((value) => {
      const next = value === 'lyrics' ? 'id' : 'lyrics';
      setSetting('review.mode', next);
      return next;
    });
  }, []);


  // The window inside the 30s preview that this card always hears.
  const snippetOffsetSec = useMemo(() => {
    if (!current) return 0;
    const windowSec = Math.max(1, PREVIEW_SECONDS - snippetSeconds);
    return stableHash(`${current.track_id}:${current.segment_index}`) % windowSec;
  }, [current, snippetSeconds]);

  // A preview is a 30s MP3, so the snippet is a window inside it: seek on the
  // rising edge, play natively, let the timer stop at snippetSeconds. The same
  // card always hears the same window; different cards land elsewhere.
  useEffect(() => {
    if (currentUri.current !== uri) {
      currentUri.current = uri;
      started.current = false;
    }
    if (!playing) {
      started.current = false;
      stopPlayback();
      return;
    }
    if (started.current || !uri) return;
    started.current = true;
    playSource(uri, snippetOffsetSec);
  }, [playing, playback.isLoaded, uri, snippetOffsetSec]);

  useEffect(() => {
    const tick = 100;
    if (playing) {
      timer.current = setInterval(() => {
        setElapsedMs((value) => {
          const next = value + tick;
          if (next >= snippetSeconds * 1000) {
            setPlaying(false);
            return snippetSeconds * 1000;
          }
          return next;
        });
      }, tick);
    }
    return () => {
      if (timer.current) clearInterval(timer.current);
      timer.current = null;
    };
  }, [playing, snippetSeconds]);

  const grade = useCallback(
    (value: Grade) => {
      if (!current || phase !== 'revealed') return;
      recordReview({
        trackId: current.track_id,
        segmentIndex: current.segment_index,
        grade: value,
        audioSource: audio?.source === 'preview' && !flagged ? 'preview' : 'demo',
        strategy,
        now: new Date(),
      });
      setDone((n) => n + 1);
      setIndex((i) => i + 1);
    },
    [current, phase, audio, flagged, strategy],
  );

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
  const progress = elapsedMs / (snippetSeconds * 1000);
  const remaining = Math.max(0, Math.ceil(snippetSeconds - elapsedMs / 1000));

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View
        style={{
          paddingHorizontal: spacing.lg,
          paddingTop: 56,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          borderBottomWidth: 1,
          borderBottomColor: t.line,
          paddingBottom: spacing.md,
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
            fontFamily: 'Menlo',
            fontSize: 11,
            letterSpacing: 1.6,
          }}
        >
          CARD {index + 1}/{queue.length} · {done} GRADED
        </Text>
        <A11yPressable
          label="Report wrong song audio"
          onPress={() => {
            flagAudioMatch(current.track_id);
            setFlagged(true);
            setPreviewUrl(null);
            setAudio((prev) =>
              prev
                ? { ...prev, previewUrl: null, source: 'demo', flagged: true }
                : {
                    previewUrl: null,
                    previewDurationSec: 0,
                    flagged: true,
                    source: 'demo',
                  },
            );
            Alert.alert(
              'Noted',
              'Wrong match flagged on this device. You will hear demo audio for this card.',
            );
          }}
          style={{ height: target, minWidth: target, justifyContent: 'center' }}
        >
          <Text style={{ color: t.faint, fontSize: 11, textDecorationLine: 'underline' }}>
            wrong song?
          </Text>
        </A11yPressable>
      </View>

      <View style={{ paddingHorizontal: spacing.lg, paddingTop: spacing.lg, flex: 1 }}>
        <View style={{ alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
            <A11yPressable
              label="Toggle lyrics mode"
              onPress={toggleMode}
              style={{
                paddingVertical: 5,
                paddingHorizontal: spacing.md,
                borderRadius: radius.sm,
                borderWidth: 1,
                borderColor: t.line,
              }}
            >
              <Text style={{ color: t.faint, fontSize: 10, fontFamily: 'Menlo', letterSpacing: 1.4 }}>
                MODE · {mode === 'lyrics' ? 'LYRICS' : 'SONG ID'}
              </Text>
            </A11yPressable>
            <A11yPressable
              label={`Order: ${order}. Tap to cycle`}
              onPress={cycleOrder}
              style={{
                paddingVertical: 5,
                paddingHorizontal: spacing.md,
                borderRadius: radius.sm,
                borderWidth: 1,
                borderColor: t.line,
              }}
            >
              <Text style={{ color: t.faint, fontSize: 10, fontFamily: 'Menlo', letterSpacing: 1.4 }}>
                ORDER · {order.toUpperCase()}
              </Text>
            </A11yPressable>
            <A11yPressable
              label={readOpen ? 'Hide lyrics' : 'Read lyrics'}
              onPress={() => setReadOpen((value) => !value)}
              style={{
                paddingVertical: 5,
                paddingHorizontal: spacing.md,
                borderRadius: radius.sm,
                borderWidth: 1,
                borderColor: readOpen ? t.accent : t.line,
              }}
            >
              <Text style={{ color: readOpen ? t.accent : t.faint, fontSize: 10, fontFamily: 'Menlo', letterSpacing: 1.4 }}>
                READ
              </Text>
            </A11yPressable>
            {activeDeck ? (
              <A11yPressable
                label={`Deck ${activeDeck.name}. Tap to manage`}
                onPress={() => router.push('/decks')}
                style={{
                  paddingVertical: 5,
                  paddingHorizontal: spacing.md,
                  borderRadius: radius.sm,
                  borderWidth: 1,
                  borderColor: t.accent,
                }}
              >
                <Text
                  numberOfLines={1}
                  style={{ color: t.accent, fontSize: 10, fontFamily: 'Menlo', letterSpacing: 1.4, maxWidth: 130 }}
                >
                  DECK · {activeDeck.name.toUpperCase()}
                </Text>
              </A11yPressable>
            ) : null}
          </View>
          {phase === 'listen' && mode === 'lyrics' && lyricStatus === 'ready' ? (
            <View style={{ alignItems: 'center', paddingHorizontal: spacing.sm }}>
              <Text
                style={{
                  color: t.faint,
                  fontSize: 9,
                  fontFamily: 'Menlo',
                  letterSpacing: 2.4,
                }}
              >
                NAME THE SONG FROM THE LINE
              </Text>
              <Text
                style={{
                  color: t.ink,
                  fontSize: 19,
                  lineHeight: 30,
                  fontWeight: '600',
                  textAlign: 'center',
                  marginTop: spacing.md,
                }}
              >
                “{promptLine}”
              </Text>
              <Text
                style={{
                  color: t.faint,
                  fontSize: 8,
                  fontFamily: 'Menlo',
                  letterSpacing: 2,
                  marginTop: spacing.md,
                }}
              >
                CACHED LYRICS · LRCLIB
              </Text>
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
          {phase === 'listen' && mode === 'lyrics' && lyricStatus === 'miss' ? (
            <Text style={{ color: t.faint, fontSize: 9, fontFamily: 'Menlo', letterSpacing: 1.6, marginTop: 6 }}>
              LYRICS UNAVAILABLE · SONG ID
            </Text>
          ) : null}
          {phase === 'listen' && readOpen ? (
            <View style={{ maxHeight: 146, width: '100%', marginTop: spacing.md }}>
              <ScrollView keyboardShouldPersistTaps="handled">
                <Text style={{ color: t.muted, fontSize: 12, lineHeight: 18 }}>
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
                  style={{ color: t.faint, fontSize: 10, fontFamily: 'Menlo', letterSpacing: 1.4, marginTop: 6 }}
                >
                  {formatDuration(current.duration_ms)}
                  {releaseYear(current.release_date) ? ` · ${releaseYear(current.release_date)}` : ''}
                  {' · ADDED '}
                  {formatDate(current.added_at)}
                </Text>
                <Text
                  style={{ color: t.faint, fontSize: 8, fontFamily: 'Menlo', letterSpacing: 1.2, marginTop: 6 }}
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
                <Text style={{ color: t.muted, fontSize: 10, fontFamily: 'Menlo', letterSpacing: 1.4 }}>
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
                    <Text style={{ color: t.faint, fontSize: 12, marginTop: spacing.sm }}>
                      RELEASED · {enrichment.release_date}
                    </Text>
                  ) : null}
                  {enrichment?.writers ? (
                    <Text style={{ color: t.faint, fontSize: 12, marginTop: 4 }}>
                      WRITTEN BY · {enrichment.writers}
                    </Text>
                  ) : null}
                  {enrichment?.producers ? (
                    <Text style={{ color: t.faint, fontSize: 12, marginTop: 4 }}>
                      PRODUCED BY · {enrichment.producers}
                    </Text>
                  ) : null}
                  {enrichment?.genius_id ? (
                    <A11yPressable
                      label="Open this song on Genius"
                      onPress={() => Linking.openURL(`https://genius.com/songs/${enrichment.genius_id}`)}
                      style={{ marginTop: spacing.sm, marginBottom: spacing.md }}
                    >
                      <Text style={{ color: t.accent, fontWeight: '700', fontSize: 12, letterSpacing: 1 }}>
                        OPEN ON GENIUS →
                      </Text>
                    </A11yPressable>
                  ) : null}
                </ScrollView>
              ) : null}
            </>
          )}
          {audio?.source === 'demo' && !flagged && (
            <Text
              style={{
                color: t.faint,
                fontSize: 9,
                letterSpacing: 1.5,
                fontFamily: 'Menlo',
                marginTop: 6,
              }}
            >
              DEMO AUDIO
            </Text>
          )}
        </View>

        <View style={{ marginTop: spacing.lg }}>
          <Waveform
            seed={`${current.track_id}:${current.segment_index}`}
            progress={progress}
            height={96}
            onSeek={(fraction) => {
              // Fraction of the window, not of the whole 30s — the listen
              // stays inside the snippet this card is allowed to hear.
              setElapsedMs(Math.round(fraction * snippetSeconds * 1000));
              seekPlayback(snippetOffsetSec + fraction * snippetSeconds);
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
            label={playing ? 'Pause snippet' : `Play snippet, ${snippetSeconds} seconds`}
            onPress={() => setPlaying((v) => !v)}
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
              setElapsedMs(0);
              seekPlayback(snippetOffsetSec);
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
              fontFamily: 'Menlo',
              minWidth: 64,
              textAlign: 'center',
            }}
          >
            0:{String(remaining).padStart(2, '0')}
          </Text>
        </View>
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
                    fontSize: 12,
                    letterSpacing: 1.5,
                  }}
                >
                  {label}
                </Text>
                <Text style={{ color: t.muted, fontFamily: 'Menlo', fontSize: 12 }}>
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

