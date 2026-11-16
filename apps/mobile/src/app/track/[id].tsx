import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking, ScrollView, Text, TextInput, View, type ScrollViewInstance } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { listSimilarTracks } from '@/lib/db';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { pausePlayback, playSource, resumePlayback, seekPlayback, stopPlayback, usePlayback } from '@/lib/player';
import { Waveform } from '@/components/Waveform';
import { spacing, radius, target, typeScale } from '@earworm/ui';
import { A11yPressable } from '@/components/A11yPressable';
import { TrackArtwork } from '@/components/TrackArtwork';
import { getTrack, nextReviewFor, type LibraryTrack } from '@/lib/library';
import { formatDate, formatDuration } from '@/lib/format';
import { getDemoAudioUri } from '@/lib/demoAudio';
import { PREVIEW_SECONDS, parseYouTubeInput, resolveAudio } from '@/lib/audio';
import { formatTimestamp, parseSyncedLyrics } from '@earworm/core';
import { getAudioMatch, deletePreview, setAudioMatch, setLyricsOffset, type EnrichmentRow } from '@/lib/db';
import { ensureEnrichment } from '@/lib/enrichment';
import { useTokens } from '@/theme';

const LENGTHS = [10, 15, 20, 30];

export default function TrackScreen() {
  const t = useTokens();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  // Siblings by same album, then same artist, then same decade — pure SQL.
  const [similar] = useState(() => (id ? listSimilarTracks(id, 8) : []));
  const [track, setTrack] = useState<LibraryTrack | null>(null);
  const [due, setDue] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [demoUri, setDemoUri] = useState<string | null>(null);
  const [source, setSource] = useState<'preview' | 'youtube' | 'demo' | 'unavailable'>('demo');
  const [playing, setPlaying] = useState(false);
  const [startSec, setStartSec] = useState(0);
  const [lengthSec, setLengthSec] = useState(15);
  const [videoId, setVideoId] = useState<string | null>(null); // pinned link, else search
  const [link, setLink] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [enrichment, setEnrichment] = useState<EnrichmentRow | null>(null);
  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [lyricsView, setLyricsView] = useState<'synced' | 'full'>('synced');
  const [previewFailed, setPreviewFailed] = useState(false);
  // Excerpt calibration: null means "not set on this device yet".
  const [offsetOverride, setOffsetOverride] = useState<number | null>(null);
  const syncedLines = useRef<ReturnType<typeof parseSyncedLyrics> | null>(null);
  syncedLines.current = enrichment?.lyrics_synced ? parseSyncedLyrics(enrichment.lyrics_synced) : null;
  const lyricsOffsetMs = Math.max(0, offsetOverride ?? enrichment?.offset_ms ?? 0);

  const uri = previewUrl ?? demoUri;
  const playback = usePlayback();
  const uriRef = useRef<string | null>(null);
  const timeRef = useRef(0);
  timeRef.current = playback.currentTime;

  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      const found = getTrack(id);
      setTrack(found);
      setDue(nextReviewFor(id));
    }, [id]),
  );

  // Leaving the view must silence it; the singleton player is shared with the
  // review loop and nothing should play behind another screen.
  useFocusEffect(
    useCallback(
      () => () => {
        stopPlayback();
        setPlaying(false);
      },
      [],
    ),
  );

  useEffect(() => {
    if (!track) return;
    setPlaying(false);
    setPreviewUrl(null);
    setDemoUri(null);
    setSource('demo');
    setPreviewFailed(false);
    setVideoId(null);
    setStartSec(0);
    let cancelled = false;
    resolveAudio(track.trackId, track.title, track.artist, track.durationMs).then((resolved) => {
      if (cancelled) return;
      setSource(resolved.source);
      setPreviewUrl(resolved.previewUrl);
      // Real songs never get a generated stand-in.
      if (resolved.source === 'demo') {
        getDemoAudioUri(track.trackId).then((next) => {
          if (!cancelled) setDemoUri(next);
        });
      }
    });
    setVideoId(getAudioMatch(track.trackId)?.youtube_id ?? null);
    setEnrichment(null);
    setLyricsOpen(false);
    ensureEnrichment({
      trackId: track.trackId,
      title: track.title,
      artist: track.artist,
      album: track.album,
      durationMs: track.durationMs,
    }).then((row) => {
      if (!cancelled) setEnrichment(row);
    });
    return () => {
      cancelled = true;
    };
  }, [track?.trackId]);

  // Native preview playback: a new source starts at the chosen offset, while
  // pause/resume keeps the position it already has.
  useEffect(() => {
    if (!uri) return;
    if (!playing) {
      pausePlayback();
      return;
    }
    if (uriRef.current !== uri) {
      uriRef.current = uri;
      playSource(uri, startSec);
      return;
    }
    if (playback.isLoaded && playback.uri === uri) {
      resumePlayback();
      return;
    }
    playSource(uri, startSec);
  }, [playing, uri, startSec, playback.isLoaded, playback.uri]);

  // A preview that refuses to load is dead on this device — drop it so the
  // next visit re-resolves. Only a demo card may fall back to a tone.
  useEffect(() => {
    if (!playback.error || !previewUrl || !track) return;
    deletePreview(track.trackId);
    setPreviewUrl(null);
    setSource(track.source === 'demo' ? 'demo' : 'unavailable');
    setPreviewFailed(true);
  }, [playback.error, previewUrl, track?.trackId]);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      if (timeRef.current >= startSec + lengthSec) {
        pausePlayback();
        setPlaying(false);
      }
    }, 200);
    return () => clearInterval(timer);
  }, [playing, startSec, lengthSec]);

  const previewSeconds = playback.duration || PREVIEW_SECONDS;
  const totalSeconds = Math.max(lengthSec, Math.floor(previewSeconds));
  // Karaoke cursor: playback position plus the excerpt offset, mapped to the
  // last timestamped line at or before it. Demo tones have no real song
  // behind them, so the cursor is meaningless there and stays unlit.
  const activeLineIndex = useMemo(() => {
    const lines = syncedLines.current;
    if (!lines || lines.length === 0 || source !== 'preview') return -1;
    const cursor = playback.currentTime * 1000 + lyricsOffsetMs;
    let found = -1;
    for (let index = 0; index < lines.length; index += 1) {
      if (lines[index].timeMs <= cursor) found = index;
      else break;
    }
    return found;
  }, [playback.currentTime, lyricsOffsetMs, source, enrichment?.lyrics_synced]);

  const syncedScroll = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    if (activeLineIndex < 0) return;
    syncedScroll.current?.scrollTo({
      y: Math.max(0, activeLineIndex * 24 - 72),
      animated: true,
    });
  }, [activeLineIndex]);

  const nudgeOffset = (deltaMs: number) => {
    const next = Math.max(0, lyricsOffsetMs + deltaMs);
    setOffsetOverride(next);
    if (track) setLyricsOffset(track.trackId, next);
  };
  const playFrom = (seconds: number) => {
    const next = Math.max(0, Math.min(seconds, Math.max(0, previewSeconds - lengthSec)));
    setStartSec(next);
    seekPlayback(next);
  };

  const shuffle = () => {
    if (!playing) setPlaying(true);
    const floor = Math.max(0, Math.floor(previewSeconds - lengthSec));
    playFrom(floor > 0 ? Math.floor(Math.random() * floor) : 0);
  };

  const cycleLength = () => {
    const index = LENGTHS.indexOf(lengthSec);
    setLengthSec(LENGTHS[(index + 1) % LENGTHS.length]);
  };

  // YouTube refuses embedded playback for this client class (error 152-4),
  // so the video opens the app, not an iframe. A pinned link wins; otherwise
  // YouTube search for the exact track.
  const openVideo = () => {
    if (!track) return;
    const url = videoId
      ? `https://www.youtube.com/watch?v=${videoId}`
      : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${track.artist} ${track.title}`)}`;
    void Linking.openURL(url);
  };

  const saveLink = () => {
    if (!track) return;
    const parsed = parseYouTubeInput(link);
    if (!parsed) {
      setLinkError('No video id in that link.');
      return;
    }
    setAudioMatch(track.trackId, parsed, 1, 'manual');
    setVideoId(parsed);
    setLink('');
    setLinkError(null);
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View
        style={{
          paddingHorizontal: spacing.lg,
          paddingTop: insets.top + spacing.md,
          paddingBottom: spacing.md,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.sm,
        }}
      >
        <A11yPressable
          label="Back to library"
          onPress={() => router.back()}
          style={{ height: target, width: target, alignItems: 'center', justifyContent: 'center' }}
        >
          <Ionicons name="chevron-back" size={24} color={t.muted} />
        </A11yPressable>
        <Text style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 1.6 }}>
          TRACK · VIEW
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 48 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.base }}>
          <TrackArtwork
            title={track?.title ?? '?'}
            artworkUrl={track?.artworkUrl ?? null}
            size={96}
          />
          <View style={{ flex: 1 }}>
            <Text
              accessibilityRole="header"
              style={{ color: t.ink, fontSize: 26, fontWeight: '800', letterSpacing: -0.6 }}
            >
              {track?.title ?? '—'}
            </Text>
            <Text style={{ color: t.muted, fontSize: 15, marginTop: 4 }}>{track?.artist ?? ''}</Text>
            {track?.album ? (
              <Text style={{ color: t.faint, fontSize: 13, marginTop: 2 }}>{track.album}</Text>
            ) : null}
            {track ? (
              <View style={{ flexDirection: 'row', gap: spacing.base, marginTop: spacing.sm }}>
                <A11yPressable
                  label={`Open artist ${track.artist}`}
                  onPress={() =>
                    router.push({ pathname: '/artist', params: { name: track.artist } })
                  }
                >
                  <Text
                    style={{ color: t.accent, fontSize: typeScale.caption, fontWeight: '700', letterSpacing: 1 }}
                  >
                    ARTIST →
                  </Text>
                </A11yPressable>
                {track.album ? (
                  <A11yPressable
                    label={`Open album ${track.album}`}
                    onPress={() =>
                      router.push({ pathname: '/album', params: { album: track.album } })
                    }
                  >
                    <Text
                      style={{ color: t.accent, fontSize: typeScale.caption, fontWeight: '700', letterSpacing: 1 }}
                    >
                      ALBUM →
                    </Text>
                  </A11yPressable>
                ) : null}
              </View>
            ) : null}
          </View>
        </View>

        <View style={{ marginTop: spacing.lg }}>
          <Row label="ADDED" value={formatDate(track?.addedAt)} />
          <Row label="LENGTH" value={formatDuration(track?.durationMs ?? 0)} />
          <Row label="RELEASED" value={enrichment?.release_date ?? 'Not found'} />
          <Row label="NEXT REVIEW" value={due ? formatDate(due) : 'Not scheduled'} />
          <Row
            label="SOURCE"
            value={track?.source === 'demo' ? 'Demo library' : 'Spotify save'}
          />
        </View>

        <View
          style={{
            marginTop: spacing.lg,
            paddingTop: spacing.base,
            borderTopWidth: 1,
            borderTopColor: t.line,
            gap: spacing.md,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md }}>
            <A11yPressable
              label={playing ? 'Pause audio' : 'Play audio'}
              onPress={() => {
                if (!playing && timeRef.current >= startSec + lengthSec - 0.2) {
                  seekPlayback(startSec);
                }
                setPlaying((value) => !value);
              }}
              disabled={!uri}
              style={{
                height: 52,
                width: 52,
                borderRadius: 26,
                backgroundColor: uri ? t.accent : t.panel2,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons
                name={playing ? 'pause' : 'play'}
                size={24}
                color={uri ? t.onAccent : t.faint}
              />
            </A11yPressable>

            <View style={{ flex: 1 }}>
              <Text style={{ color: t.ink, fontWeight: '700', fontSize: 14 }}>
                {source === 'preview'
                  ? 'Deezer preview'
                  : source === 'demo'
                    ? 'Generated tone'
                    : source === 'unavailable'
                      ? 'Real audio unavailable'
                      : 'Audio'}
              </Text>
              <Text style={{ color: t.muted, fontSize: typeScale.caption, marginTop: 2, fontVariant: ['tabular-nums'] }}>
                {uri
                  ? `${clock(playback.currentTime)} · window ${clock(startSec)} → ${clock(startSec + lengthSec)} of ${clock(previewSeconds)}`
                  : source === 'unavailable'
                    ? 'No licensed preview found for this song.'
                    : 'Resolving audio…'}
              </Text>
              {source === 'unavailable' && track?.spotifyUrl ? (
                <A11yPressable
                  label="Open this song in Spotify"
                  onPress={() => {
                    if (track.spotifyUrl) void Linking.openURL(track.spotifyUrl);
                  }}
                  style={{ marginTop: spacing.xs }}
                >
                  <Text style={{ color: t.accent, fontSize: typeScale.caption, letterSpacing: 1.2 }}>
                    OPEN IN SPOTIFY →
                  </Text>
                </A11yPressable>
              ) : null}
              {previewFailed ? (
                <Text style={{ color: t.again, fontSize: typeScale.caption, marginTop: 2 }}>
                  {source === 'demo'
                    ? 'Preview failed — the generated tone is standing in.'
                    : 'Preview failed — no audio for this song.'}
                </Text>
              ) : null}
            </View>

            <A11yPressable
              label="Replay from the selected start"
              onPress={() => {
                if (!uri) return;
                seekPlayback(startSec);
                setPlaying(true);
              }}
              disabled={!uri}
              style={{
                height: 40,
                width: 40,
                borderRadius: radius.sm,
                borderWidth: 1,
                borderColor: t.line,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="refresh" size={18} color={uri ? t.muted : t.faint} />
            </A11yPressable>
            <A11yPressable
              label="Shuffle to a random segment"
              onPress={shuffle}
              disabled={!uri}
              style={{
                height: 40,
                width: 40,
                borderRadius: radius.sm,
                borderWidth: 1,
                borderColor: t.line,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons name="shuffle" size={18} color={uri ? t.muted : t.faint} />
            </A11yPressable>
          </View>

          <Waveform
            seed={track?.trackId ?? 'unknown'}
            progress={Math.min(1, playback.currentTime / Math.max(1, previewSeconds))}
            height={72}
            onSeek={(fraction) => {
              const next = Math.round(fraction * previewSeconds);
              setStartSec(next);
              seekPlayback(next);
            }}
          />

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Text style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 1.2 }}>
              START
            </Text>
            <Chip label="−5s" onPress={() => playFrom(startSec - 5)} />
            <Chip label="+5s" onPress={() => playFrom(startSec + 5)} />
            <View style={{ flex: 1 }} />
            <Chip label={`${lengthSec}s WINDOW`} onPress={cycleLength} />
          </View>
        </View>

        <View
          style={{
            marginTop: spacing.lg,
            paddingTop: spacing.base,
            borderTopWidth: 1,
            borderTopColor: t.line,
            gap: spacing.md,
          }}
        >
          <A11yPressable
            label="Toggle lyrics and credits"
            onPress={() => setLyricsOpen((value) => !value)}
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}
          >
            <Text style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 1.4 }}>
              LYRICS + CREDITS
            </Text>
            <Ionicons
              name={lyricsOpen ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={t.faint}
            />
          </A11yPressable>

          {lyricsOpen ? (
            <>
              {enrichment?.instrumental === 1 ? (
                <Text style={{ color: t.muted, fontSize: 13 }}>Instrumental — no lyrics.</Text>
              ) : (
                <>
                  <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
                    {enrichment?.lyrics_synced ? (
                      <Chip
                        label="SYNCED"
                        onPress={() => setLyricsView('synced')}
                        selected={lyricsView === 'synced'}
                      />
                    ) : null}
                    {enrichment?.lyrics_plain ? (
                      <Chip
                        label="FULL"
                        onPress={() => setLyricsView('full')}
                        selected={lyricsView === 'full'}
                      />
                    ) : null}
                  </View>
                  {lyricsView === 'synced' && enrichment?.lyrics_synced && syncedLines.current?.length ? (
                    <View style={{ maxHeight: 300 }}>
                      <ScrollView ref={syncedScroll} keyboardShouldPersistTaps="handled">
                        {syncedLines.current.map((line, index) => {
                          const active = index === activeLineIndex;
                          return (
                            <A11yPressable
                              key={index}
                              label={`At ${formatTimestamp(line.timeMs)}: ${line.text}`}
                              onPress={() =>
                                videoId &&
                                Linking.openURL(
                                  `https://www.youtube.com/watch?v=${videoId}&t=${Math.floor(line.timeMs / 1000)}s`,
                                )
                              }
                              style={{
                                flexDirection: 'row',
                                gap: spacing.md,
                                paddingVertical: 3,
                                paddingHorizontal: spacing.xs,
                                borderRadius: radius.sm,
                                backgroundColor: active ? t.panel2 : 'transparent',
                              }}
                              disabled={!videoId}
                            >
                              <Text
                                style={{
                                  color: active ? t.accent : t.faint,
                                                                    fontSize: typeScale.caption,
                                  lineHeight: 22,
                                  width: 34,
                                }}
                              >
                                {formatTimestamp(line.timeMs)}
                              </Text>
                              <Text
                                style={{
                                  color: active ? t.ink : t.muted,
                                  fontSize: 14,
                                  lineHeight: 22,
                                  flex: 1,
                                  fontWeight: active ? '700' : '400',
                                }}
                              >
                                {line.text}
                              </Text>
                            </A11yPressable>
                          );
                        })}
                      </ScrollView>
                    </View>
                  ) : enrichment?.lyrics_plain ? (
                    <View style={{ maxHeight: 300 }}>
                      <ScrollView keyboardShouldPersistTaps="handled">
                        <Text style={{ color: t.ink, fontSize: 14, lineHeight: 23 }}>
                          {enrichment.lyrics_plain}
                        </Text>
                      </ScrollView>
                    </View>
                  ) : (
                    <Text style={{ color: t.faint, fontSize: 12 }}>
                      {enrichment
                        ? enrichment.lyrics_source === 'error'
                          ? 'Couldn’t reach the lyrics service.'
                          : 'Not in LRCLIB.'
                        : 'Looking up lyrics…'}
                    </Text>
                  )}
                  {lyricsView === 'synced' && enrichment?.lyrics_synced ? (
                    <>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: spacing.xs,
                          marginTop: spacing.sm,
                        }}
                      >
                        <Text style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 1.2 }}>
                          OFFSET
                        </Text>
                        <Chip label="−5s" onPress={() => nudgeOffset(-5000)} />
                        <Chip label="−1s" onPress={() => nudgeOffset(-1000)} />
                        <Text
                          style={{
                            color: t.muted,
                            fontSize: typeScale.caption,
                            fontVariant: ['tabular-nums'],
                            minWidth: 36,
                            textAlign: 'center',
                          }}
                        >
                          +{formatTimestamp(lyricsOffsetMs)}
                        </Text>
                        <Chip label="+1s" onPress={() => nudgeOffset(1000)} />
                        <Chip label="+5s" onPress={() => nudgeOffset(5000)} />
                      </View>
                      <Text style={{ color: t.faint, fontSize: typeScale.caption, lineHeight: 15 }}>
                        Offset is the song position at preview 0:00. Nudge until the lit line
                        lands on the vocal — it is saved per song and used by lyric prompts.
                      </Text>
                    </>
                  ) : null}
                </>
              )}
              {enrichment?.writers ? (
                <Row label="WRITERS" value={enrichment.writers} />
              ) : null}
              {enrichment?.producers ? (
                <Row label="PRODUCERS" value={enrichment.producers} />
              ) : null}
              {enrichment?.genius_id ? (
                <A11yPressable
                  label="Open this song on Genius"
                  onPress={() => Linking.openURL(`https://genius.com/songs/${enrichment.genius_id}`)}
                  style={{ height: target, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Text style={{ color: t.accent, fontWeight: '700', fontSize: typeScale.caption, letterSpacing: 1.2 }}>
                    OPEN ON GENIUS →
                  </Text>
                </A11yPressable>
              ) : null}
            </>
          ) : (
            <Text style={{ color: t.faint, fontSize: 12 }}>
              {enrichment?.lyrics_plain
                ? 'Lyrics and credits ready — tap to expand'
                : enrichment
                  ? enrichment.lyrics_source === 'error'
                    ? 'Lyrics unavailable — tap for credits'
                    : 'Not in LRCLIB — tap for credits'
                  : 'Looking up lyrics and credits…'}
            </Text>
          )}
        </View>

        <View style={{ marginTop: spacing.lg }}>
          <A11yPressable
            label={videoId ? 'Open the pinned video for this track' : 'Search this track on YouTube'}
            onPress={openVideo}
            style={{
              height: 44,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: t.line,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text style={{ color: t.muted, fontSize: typeScale.caption, fontWeight: '700', letterSpacing: 1.2 }}>
              {videoId ? 'OPEN PINNED VIDEO →' : 'SEARCH ON YOUTUBE →'}
            </Text>
          </A11yPressable>
          <Text style={{ color: t.faint, fontSize: typeScale.caption, marginTop: 6 }}>
            YouTube embeds are refused inside apps since late 2026 (error 152-4). The app hands the song to YouTube instead — audio plays in-app from the Deezer preview.
          </Text>
        </View>

        <View style={{ marginTop: spacing.lg }}>
          <Text style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 1.4 }}>
            WRONG VIDEO?
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm }}>
            <TextInput
              value={link}
              onChangeText={(value) => {
                setLink(value);
                setLinkError(null);
              }}
              placeholder="Paste a YouTube link"
              placeholderTextColor={t.faint}
              autoCapitalize="none"
              autoCorrect={false}
              accessibilityLabel="YouTube link for this track"
              style={{
                flex: 1,
                height: 44,
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: t.line,
                backgroundColor: t.panel,
                paddingHorizontal: spacing.md,
                color: t.ink,
                fontSize: 13,
              }}
            />
            <A11yPressable
              label="Save YouTube link"
              onPress={saveLink}
              disabled={!link.trim()}
              style={{
                height: 44,
                paddingHorizontal: spacing.base,
                borderRadius: radius.md,
                backgroundColor: link.trim() ? t.accent : t.panel2,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Text
                style={{
                  color: link.trim() ? t.onAccent : t.faint,
                  fontWeight: '700',
                  fontSize: typeScale.caption,
                  letterSpacing: 0.8,
                }}
              >
                SAVE
              </Text>
            </A11yPressable>
          </View>
          <Text style={{ color: linkError ? t.again : t.faint, fontSize: typeScale.caption, marginTop: 6 }}>
            {linkError ?? 'The pinned link is what OPEN PINNED VIDEO opens. The preview still comes from Deezer.'}
          </Text>
        </View>

        {similar.length > 0 ? (
          <View style={{ marginTop: spacing.lg }}>
            <Text style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 2 }}>
              SIMILAR · ALBUM / ARTIST / DECADE
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: spacing.md, paddingTop: spacing.sm }}
            >
              {similar.map((row) => (
                <A11yPressable
                  key={row.track_id}
                  label={`Open ${row.title}`}
                  onPress={() => router.push(`/track/${row.track_id}`)}
                  style={{ width: 112, alignItems: 'center' }}
                >
                  <TrackArtwork title={row.title} artworkUrl={row.artwork_url} size={112} />
                  <Text
                    numberOfLines={2}
                    style={{ color: t.ink, fontSize: typeScale.caption, lineHeight: 15, marginTop: 6, alignSelf: 'stretch' }}
                  >
                    {row.title}
                  </Text>
                  <Text
                    numberOfLines={1}
                    style={{ color: t.muted, fontSize: typeScale.caption, marginTop: 1, alignSelf: 'stretch' }}
                  >
                    {row.artist}
                  </Text>
                </A11yPressable>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {track?.unavailable ? (
          <Text style={{ color: t.again, fontSize: typeScale.caption, marginTop: spacing.md }}>
            This track is no longer in the Spotify library — kept here so review history stays intact.
          </Text>
        ) : null}
      </ScrollView>
    </View>
  );
}

function Chip({
  label,
  onPress,
  selected = false,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
}) {
  const t = useTokens();
  return (
    <A11yPressable
      label={label}
      onPress={onPress}
      style={{
        paddingVertical: 6,
        paddingHorizontal: spacing.sm,
        borderRadius: radius.sm,
        borderWidth: 1,
        borderColor: selected ? t.accent : t.line,
        backgroundColor: selected ? t.accent : 'transparent',
      }}
    >
      <Text
        style={{
          color: selected ? t.onAccent : t.muted,
          fontSize: typeScale.caption,
                    letterSpacing: 1,
        }}
      >
        {label}
      </Text>
    </A11yPressable>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  const t = useTokens();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingVertical: spacing.sm,
        borderTopWidth: 1,
        borderTopColor: t.line,
      }}
    >
      <Text style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 1.4 }}>
        {label}
      </Text>
      <Text style={{ color: t.ink, fontSize: 13 }}>{value}</Text>
    </View>
  );
}

function clock(seconds: number): string {
  const value = Math.max(0, Math.round(seconds));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
}
