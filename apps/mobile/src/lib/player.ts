import {
  createAudioPlayer,
  setAudioModeAsync,
  setIsAudioActiveAsync,
  type AudioPlayer,
  type AudioStatus,
} from 'expo-audio';
import { useSyncExternalStore } from 'react';

// A music trainer that goes silent with the ring switch is broken by definition.
// One-time session setup: audible in silent mode, exclusive while playing.
let sessionReady: Promise<void> | null = null;

function primeAudio(): Promise<void> {
  if (!sessionReady) {
    sessionReady = Promise.all([
      setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix' }),
      setIsAudioActiveAsync(true),
    ])
      .then(() => undefined)
      .catch(() => {
        // The player still has a chance; a failed mode set must not block UI.
        sessionReady = null;
      });
  }
  return sessionReady;
}

void primeAudio();

export interface PlaybackState {
  uri: string | null;
  playing: boolean;
  currentTime: number;
  duration: number;
  isLoaded: boolean;
  didJustFinish: boolean;
  error: string | null;
}

// One player for the whole app. Two screens (review, track, album) can never
// sound at once — playSource silences whatever was playing before it starts.
// This is the fix for "a song isn't playing": nothing plays behind this gate.
let player: AudioPlayer | null = null;
let uri: string | null = null;
let pendingStart: number | null = null;
let loadTimer: ReturnType<typeof setTimeout> | null = null;
// A seek started for source A must never call play() after source B replaced it.
let sourceToken = 0;
// A seek owns playback until it lands; a resume effect must not play the old
// frame while the new position is still being applied.
let seeking = false;
let state: PlaybackState = {
  uri: null,
  playing: false,
  currentTime: 0,
  duration: 0,
  isLoaded: false,
  didJustFinish: false,
  error: null,
};
const listeners = new Set<(next: PlaybackState) => void>();

function clearLoadTimer(): void {
  if (loadTimer) clearTimeout(loadTimer);
  loadTimer = null;
}

function ensure(): AudioPlayer {
  if (!player) {
    player = createAudioPlayer(null, {
      // 250ms keeps the karaoke cursor and waveform close to the ear.
      updateInterval: 250,
      // The next card should start instantly; the session is already ours.
      keepAudioSessionActive: true,
    });
    player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
      state = {
        uri,
        playing: status.playing,
        currentTime: status.currentTime,
        duration: status.duration,
        isLoaded: status.isLoaded,
        didJustFinish: status.didJustFinish,
        error: status.error ?? null,
      };
      if (status.error) {
        pendingStart = null;
        clearLoadTimer();
      }
      // After a swap, playing must wait for the new source — seeking while it
      // is still loading is where silent failures come from.
      if (status.isLoaded && pendingStart !== null && player) {
        const start = pendingStart;
        pendingStart = null;
        clearLoadTimer();
        runSeekedPlay(player, start);
      }
      emit();
    });
  }
  return player;
}

function emit(): void {
  for (const listener of listeners) listener(state);
}

export function subscribePlayback(
  listener: (next: PlaybackState) => void,
): () => void {
  listeners.add(listener);
  listener(state);
  return () => {
    listeners.delete(listener);
  };
}

export function getPlayback(): PlaybackState {
  return state;
}

export function usePlayback(): PlaybackState {
  return useSyncExternalStore(subscribePlayback, getPlayback, getPlayback);
}

function runSeekedPlay(shared: AudioPlayer, start: number): void {
  const token = sourceToken;
  seeking = true;
  void shared.seekTo(start)
    .then(() => {
      seeking = false;
      if (token === sourceToken) shared.play();
    })
    .catch(() => {
      seeking = false;
    });
}

function startLoaded(shared: AudioPlayer, start: number): void {
  runSeekedPlay(shared, start);
}

function armLoadTimeout(nextUri: string): void {
  clearLoadTimer();
  loadTimer = setTimeout(() => {
    if (uri !== nextUri || state.isLoaded) return;
    pendingStart = null;
    state = {
      ...state,
      uri,
      playing: false,
      isLoaded: false,
      error: 'Audio did not load in time.',
    };
    emit();
  }, 15_000);
}

// Replace the source and start from `startSeconds`. Anything playing is
// silenced first; the source must be a plain URI (Deezer MP3, demo WAV) —
// there is no provisioning path through a WebView.
export function playSource(nextUri: string, startSeconds = 0, restart = false): void {
  void primeAudio();
  const shared = ensure();
  const start = Math.max(0, startSeconds);
  // An ended AVPlayer ignores seekTo; replace is the reliable restart.
  if (uri !== nextUri || restart) {
    uri = nextUri;
    sourceToken += 1;
    pendingStart = start;
    state = {
      ...state,
      uri,
      playing: true,
      currentTime: 0,
      duration: 0,
      isLoaded: false,
      didJustFinish: false,
      error: null,
    };
    shared.replace(nextUri);
    armLoadTimeout(nextUri);
    emit();
    return;
  }
  pendingStart = null;
  if (state.isLoaded) {
    sourceToken += 1;
    // Publish the new position now: the end-of-window check must not read the
    // previous play's final frame and stop this one before it starts.
    state = { ...state, playing: true, currentTime: start, didJustFinish: false, error: null };
    emit();
    startLoaded(shared, start);
    return;
  }
  // Same source that is still loading: keep the requested start for the
  // status listener rather than seeking into a half-loaded item.
  pendingStart = start;
  armLoadTimeout(nextUri);
  emit();
}

export function pausePlayback(): void {
  pendingStart = null;
  clearLoadTimer();
  if (player) player.pause();
}

export function resumePlayback(): void {
  void primeAudio();
  const shared = ensure();
  if (uri !== null && state.isLoaded && !seeking) shared.play();
}

export function stopPlayback(): void {
  if (!player) return;
  pendingStart = null;
  clearLoadTimer();
  player.pause();
  state = { ...state, playing: false, currentTime: 0 };
  emit();
}

export function seekPlayback(seconds: number): void {
  const shared = ensure();
  if (uri === null) return;
  const start = Math.max(0, seconds);
  // A user seek wins over a queued source-start; otherwise the status listener
  // would seek back to the window head on load and discard the drag.
  pendingStart = null;
  clearLoadTimer();
  // Same stale-clock reason as playSource: consumers gate on currentTime.
  state = { ...state, currentTime: start, didJustFinish: false };
  emit();
  seeking = true;
  void shared.seekTo(start).finally(() => {
    seeking = false;
  });
}

export function replayPlayback(): void {
  if (uri !== null) playSource(uri, 0);
}
