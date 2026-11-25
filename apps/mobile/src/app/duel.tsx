import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { spacing, target, typeScale } from '@earworm/ui';
import {
  createDuel,
  createLocalDuelTransport,
  createRemoteDuelTransport,
  duelProgress,
  duelWinner,
  type DuelState,
  type DuelTransport,
} from '@earworm/core';
import { A11yPressable } from '@/components/A11yPressable';
import { Button, Hairline, Numeral, Segments, TabHeader } from '@/components/ui';
import { getDemoAudioUri } from '@/lib/demoAudio';
import { getTracks } from '@/lib/db';
import { buildDuelPrompts } from '@/lib/duel';
import { playSource, stopPlayback } from '@/lib/player';
import { useTokens } from '@/theme';

const MODES = ['Hot seat', 'Online'] as const;
type Mode = (typeof MODES)[number];

export default function DuelScreen() {
  const t = useTokens();
  const tracks = useMemo(() => getTracks(), []);
  const prompts = useMemo(() => buildDuelPrompts(tracks), [tracks]);
  const [mode, setMode] = useState<Mode>('Hot seat');
  const [code, setCode] = useState('');
  const [state, setState] = useState<DuelState | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const unsubscribe = useRef<(() => void) | null>(null);

  const baseUrl = process.env.EXPO_PUBLIC_DUEL_URL ?? '';
  const transport = useMemo<DuelTransport>(
    () =>
      mode === 'Online'
        ? createRemoteDuelTransport(baseUrl)
        : createLocalDuelTransport(),
    [mode, baseUrl],
  );

  useEffect(() => () => unsubscribe.current?.(), []);

  const start = useCallback(async () => {
    if (prompts.length === 0) return;
    unsubscribe.current?.();
    setError(null);
    const roomCode = mode === 'Online' ? code.trim().toUpperCase() : 'HOTSEAT';
    if (mode === 'Online' && !/^[A-Z0-9]{4,12}$/.test(roomCode)) {
      setError('Use 4–12 letters or numbers');
      return;
    }
    if (mode === 'Online' && !baseUrl) {
      setError('Online needs EXPO_PUBLIC_DUEL_URL');
      return;
    }
    try {
      const room = await transport.create({
        code: roomCode,
        prompts,
        players: [
          { id: 'a', name: 'Player 1' },
          { id: 'b', name: 'Player 2' },
        ],
        seed: roomCode,
      });
      setState(room);
      setSelected(null);
      if (mode === 'Online') {
        unsubscribe.current = transport.subscribe(roomCode, setState);
      }
    } catch {
      // An unreachable host must not strand the players: fall back to one
      // device with the same deal rather than showing a dead screen.
      setMode('Hot seat');
      setState(
        createDuel({
          code: 'HOTSEAT',
          prompts,
          players: [
            { id: 'a', name: 'Player 1' },
            { id: 'b', name: 'Player 2' },
          ],
          seed: 'HOTSEAT',
        }),
      );
      setSelected(null);
      setError('Online unavailable — hot seat started');
    }
  }, [prompts, mode, code, transport, baseUrl]);

  const join = useCallback(async () => {
    unsubscribe.current?.();
    setError(null);
    const roomCode = code.trim().toUpperCase();
    if (!/^[A-Z0-9]{4,12}$/.test(roomCode)) {
      setError('Use 4–12 letters or numbers');
      return;
    }
    if (!baseUrl) {
      setError('Online needs EXPO_PUBLIC_DUEL_URL');
      return;
    }
    try {
      unsubscribe.current = transport.subscribe(roomCode, (next) => {
        setState(next);
        setError(null);
      });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Room not found');
    }
  }, [code, transport, baseUrl]);

  const progress = state ? duelProgress(state) : null;
  const promptIndex = progress ? Math.floor(progress.answered / 2) : 0;
  const prompt = state?.prompts[promptIndex];
  const playerIndex = progress ? progress.answered % 2 : 0;
  const playerId = playerIndex === 0 ? 'a' : 'b';
  const players = state?.players ?? [];
  const winner = state ? duelWinner(state) : null;
  const [clipUri, setClipUri] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    setClipUri(null);
    if (prompt) {
      void getDemoAudioUri(prompt.trackId).then((uri) => {
        if (live) setClipUri(uri);
      });
    }
    return () => {
      live = false;
      stopPlayback();
    };
  }, [prompt?.id]);

  const submit = useCallback(async () => {
    if (!state || !prompt || !selected) return;
    const next = await transport.answer(state.code, {
      promptId: prompt.id,
      playerId,
      choiceId: selected,
    });
    setState(next);
    setSelected(null);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [state, prompt, selected, transport, playerId]);

  const rematch = useCallback(() => {
    unsubscribe.current?.();
    setState(null);
    setSelected(null);
    setError(null);
  }, []);

  if (prompts.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: t.bg }}>
        <TabHeader title="Duel" action={null} />
        <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg }}>
          <Numeral value={0} label="songs available" />
          <Text style={{ color: t.muted, fontSize: typeScale.body, lineHeight: 21, marginTop: spacing.md }}>
            A duel needs four saved tracks. Sync a library first, then come back.
          </Text>
        </ScrollView>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: t.bg }}>
      <TabHeader
        title="Duel"
        action={
          <A11yPressable label="Close duel" onPress={() => router.back()} style={{ width: target, height: target, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name="close-outline" size={20} color={t.ink} />
          </A11yPressable>
        }
      />
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl }}>
        <Segments options={MODES} value={mode} onChange={(value) => setMode(value as Mode)} />

        {!state ? (
          <View style={{ paddingTop: spacing.lg }}>
            <Text style={{ color: t.muted, fontSize: typeScale.body, lineHeight: 21 }}>
              {mode === 'Hot seat'
                ? 'Two players, one device. Both answer the same questions in the same order.'
                : 'Create a room here, then open the same code on another device.'}
            </Text>
            {mode === 'Online' ? (
              <TextInput
                value={code}
                onChangeText={setCode}
                placeholder="Room code"
                placeholderTextColor={t.faint}
                autoCapitalize="characters"
                maxLength={12}
                style={{ color: t.ink, borderBottomWidth: 1, borderBottomColor: t.line, height: target, fontSize: typeScale.body, marginTop: spacing.lg }}
              />
            ) : null}
            <Button title={mode === 'Online' ? 'Create room' : 'Start duel'} onPress={start} />
            {mode === 'Online' ? <Button title="Join room" variant="quiet" onPress={join} /> : null}
          </View>
        ) : (
          <View style={{ paddingTop: spacing.lg }}>
            <Text style={{ color: t.faint, fontSize: typeScale.caption, letterSpacing: 0.7 }}>
              {state.code} · {progress?.answered}/{progress?.total}
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.base }}>
              {players.map((player) => (
                <View key={player.id}>
                  <Text style={{ color: player.id === playerId ? t.ink : t.muted, fontSize: typeScale.small }}>
                    {player.name}
                  </Text>
                  <Text style={{ color: t.ink, fontSize: 26, fontWeight: '500' }}>{state.scores[player.id] ?? 0}</Text>
                </View>
              ))}
            </View>
            <Hairline />
            {winner ? (
              <View style={{ marginTop: spacing.lg }}>
                <Numeral value={state.scores.a ?? 0} label={winner === 'draw' ? 'draw' : `${players.find((p) => p.id === winner)?.name ?? winner} wins`} />
                <Button title="Rematch" variant="quiet" onPress={rematch} />
              </View>
            ) : prompt ? (
              <View style={{ marginTop: spacing.lg }}>
                <Text style={{ color: t.ink, fontSize: typeScale.title, fontWeight: '500' }}>
                  {players[playerIndex]?.name} · name the track
                </Text>
                <Button
                  title="Play excerpt"
                  variant="quiet"
                  disabled={!clipUri}
                  onPress={() => {
                    if (clipUri) playSource(clipUri, 0);
                  }}
                />
                {prompt.choiceIds.map((id) => {
                  const track = tracks.find((item) => item.track_id === id);
                  const label = track ? `${track.title} — ${track.artist}` : id;
                  const active = selected === id;
                  return (
                    <A11yPressable
                      key={id}
                      label={label}
                      onPress={() => setSelected(id)}
                      style={{
                        minHeight: target,
                        borderBottomWidth: active ? 2 : 1,
                        borderBottomColor: active ? t.accent : t.line,
                        justifyContent: 'center',
                      }}
                    >
                      <Text style={{ color: active ? t.ink : t.muted, fontSize: typeScale.body }}>{label}</Text>
                    </A11yPressable>
                  );
                })}
                <Button title="Submit answer" disabled={!selected} onPress={submit} />
              </View>
            ) : null}
          </View>
        )}
        {error ? <Text style={{ color: t.again, fontSize: typeScale.caption, marginTop: spacing.base }}>{error}</Text> : null}
      </ScrollView>
    </View>
  );
}
