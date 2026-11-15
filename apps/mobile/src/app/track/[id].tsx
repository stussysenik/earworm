import { useCallback, useEffect, useState } from 'react';
import { Linking, ScrollView, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { WebView } from 'react-native-webview';
import { useAudioPlayer } from 'expo-audio';
import { spacing, radius, target } from '@earworm/ui';
import { A11yPressable } from '@/components/A11yPressable';
import { TrackArtwork } from '@/components/TrackArtwork';
import { getTrack, nextReviewFor, type LibraryTrack } from '@/lib/library';
import { formatDate, formatDuration } from '@/lib/format';
import { getDemoAudioUri } from '@/lib/demoAudio';
import { parseYouTubeInput, resolveYouTubeId, type AudioResolution } from '@/lib/audio';
import { setAudioMatch } from '@/lib/db';
import { useTokens } from '@/theme';

export default function TrackScreen() {
  const t = useTokens();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [track, setTrack] = useState<LibraryTrack | null>(null);
  const [due, setDue] = useState<string | null>(null);
  const [audio, setAudio] = useState<AudioResolution | null>(null);
  const [playing, setPlaying] = useState(false);
  const [demoUri, setDemoUri] = useState<string | null>(null);
  const [link, setLink] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);
  const player = useAudioPlayer(demoUri ? { uri: demoUri } : null);

  useFocusEffect(
    useCallback(() => {
      if (!id) return;
      const found = getTrack(id);
      setTrack(found);
      setDue(nextReviewFor(id));
    }, [id]),
  );

  useEffect(() => {
    if (!track) return;
    setPlaying(false);
    setAudio(null);
    resolveYouTubeId(track.trackId, track.title, track.artist).then(setAudio);
    getDemoAudioUri(track.trackId).then(setDemoUri);
  }, [track?.trackId]);

  // Demo audio pauses natively; YouTube is an iframe, so pause unmounts it and
  // resume restarts the snippet (same tradeoff as the review screen).
  useEffect(() => {
    if (audio?.source !== 'demo') return;
    if (playing) player.play();
    else player.pause();
  }, [playing, audio?.source, player]);

  const youtubeId = audio?.source === 'youtube' ? audio.youtubeId : null;

  // A manual match is the escape hatch: it works with no API key and beats a
  // wrong auto-match. Saved to the same cache the automatic resolver reads.
  const saveLink = () => {
    if (!track) return;
    const videoId = parseYouTubeInput(link);
    if (!videoId) {
      setLinkError('No video id in that link.');
      return;
    }
    setAudioMatch(track.trackId, videoId, 1, 'manual');
    setAudio({ youtubeId: videoId, confidence: 1, flagged: false, source: 'youtube' });
    setLink('');
    setLinkError(null);
    setPlaying(true);
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <View
        style={{
          paddingHorizontal: spacing.lg,
          paddingTop: 56,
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
        <Text style={{ color: t.faint, fontSize: 10, fontFamily: 'Menlo', letterSpacing: 1.6 }}>
          TRACK
        </Text>
      </View>

      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: 48 }}>
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.base }}>
          <TrackArtwork title={track?.title ?? '?'} size={96} />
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
          </View>
        </View>

        <View style={{ marginTop: spacing.lg }}>
          <Row label="ADDED" value={formatDate(track?.addedAt)} />
          <Row label="LENGTH" value={formatDuration(track?.durationMs ?? 0)} />
          <Row label="NEXT REVIEW" value={due ? formatDate(due) : 'Not scheduled'} />
          <Row
            label="SOURCE"
            value={track?.source === 'demo' ? 'Demo library' : 'Spotify save'}
          />
        </View>

        <View
          style={{
            marginTop: spacing.lg,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: t.line,
            backgroundColor: t.panel,
            overflow: 'hidden',
          }}
        >
          {playing && youtubeId ? (
            <WebView
              originWhitelist={['*']}
              source={{ uri: `https://www.youtube.com/embed/${youtubeId}?autoplay=1&playsinline=1` }}
              mediaPlaybackRequiresUserAction={false}
              allowsInlineMediaPlayback
              style={{ width: '100%', height: 210, backgroundColor: '#000' }}
            />
          ) : null}

          <View
            style={{
              padding: spacing.base,
              flexDirection: 'row',
              alignItems: 'center',
              gap: spacing.md,
            }}
          >
            <A11yPressable
              label={playing ? 'Pause audio' : 'Play audio'}
              onPress={() => setPlaying((value) => !value)}
              disabled={!audio}
              style={{
                height: 48,
                width: 48,
                borderRadius: 24,
                backgroundColor: audio ? t.accent : t.panel2,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Ionicons
                name={playing ? 'pause' : 'play'}
                size={22}
                color={audio ? t.onAccent : t.faint}
              />
            </A11yPressable>
            <View style={{ flex: 1 }}>
              <Text style={{ color: t.ink, fontWeight: '700', fontSize: 14 }}>
                {audio
                  ? audio.source === 'youtube'
                    ? 'YouTube audio'
                    : 'Generated tone'
                  : 'Resolving audio…'}
              </Text>
              <Text style={{ color: t.muted, fontSize: 12, marginTop: 2, lineHeight: 18 }}>
                {audio
                  ? audio.source === 'youtube'
                    ? 'Matched video, played inline. Nothing is downloaded or rehosted.'
                    : 'No YouTube match or key — a tone stands in so the card still works.'
                  : 'Checking the local match cache, then YouTube.'}
              </Text>
            </View>
          </View>
        </View>

        <View style={{ marginTop: spacing.lg }}>
          <Text style={{ color: t.faint, fontSize: 10, fontFamily: 'Menlo', letterSpacing: 1.4 }}>
            WRONG AUDIO?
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
                  fontSize: 12,
                  letterSpacing: 0.8,
                }}
              >
                SAVE
              </Text>
            </A11yPressable>
          </View>
          <Text style={{ color: linkError ? t.again : t.faint, fontSize: 11, marginTop: 6 }}>
            {linkError ?? 'Paste a link or a video id — it is saved for this track, forever.'}
          </Text>
        </View>

        {youtubeId ? (
          <A11yPressable
            label="Open this track on YouTube"
            onPress={() => Linking.openURL(`https://www.youtube.com/watch?v=${youtubeId}`)}
            style={{ marginTop: spacing.md, height: 48, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ color: t.accent, fontWeight: '700', fontSize: 13, letterSpacing: 1 }}>
              OPEN ON YOUTUBE →
            </Text>
          </A11yPressable>
        ) : null}

        {track?.unavailable ? (
          <Text style={{ color: t.again, fontSize: 12, marginTop: spacing.md }}>
            This track is no longer in the Spotify library — kept here so review history stays intact.
          </Text>
        ) : null}
      </ScrollView>
    </View>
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
      <Text style={{ color: t.faint, fontSize: 10, fontFamily: 'Menlo', letterSpacing: 1.4 }}>
        {label}
      </Text>
      <Text style={{ color: t.ink, fontSize: 13, fontFamily: 'Menlo' }}>{value}</Text>
    </View>
  );
}
