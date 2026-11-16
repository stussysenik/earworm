import {
  createAudioPlayer,
  setAudioModeAsync,
  type AudioPlayer,
  type AudioStatus,
} from 'expo-audio';
import { useSyncExternalStore } from 'react';

// A music trainer that goes silent with the ring switch is broken by definition.
// One-time session setup: audible in silent mode, exclusive while playing.
void setAudioModeAsync({ playsInSilentMode: true, interruptionMode: 'doNotMix' });

export interface PlaybackState {
  uri: string | null;
  playing: boolean;
  currentTime: number;
  duration: number;
  isLoaded: boolean;
  didJustFinish: boolean;
}

// One player for the whole app. Two screens (review, track, album) can never
// sound at once — playSource silences whatever was playing before it starts.
// This is the fix for "a song isn't playing": nothing plays behind this gate.
let player: AudioPlayer | null = null;
let uri: string | null = null;
let pendingStart: number | null = null;
let state: PlaybackState = {
  uri: null,
  playing: false,
  currentTime: 0,
  duration: 0,
  isLoaded: false,
  didJustFinish: false,
};
const listeners = new Set<(next: PlaybackState) => void>();

function ensure(): AudioPlayer {
  if (!player) {
    player = createAudioPlayer(null);
    player.addListener('playbackStatusUpdate', (status: AudioStatus) => {
      state = {
        uri,
        playing: status.playing,
        currentTime: status.currentTime,
        duration: status.duration,
        isLoaded: status.isLoaded,
        didJustFinish: status.didJustFinish,
      };
      // After a swap, playing must wait for the new source — seeking while it
      // is still loading is where silent failures come from.
      if (status.isLoaded && pendingStart !== null && player) {
        const start = pendingStart;
        pendingStart = null;
        const ready = player;
        void ready.seekTo(start).then(() => ready.play());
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

// Replace the source and start from `startSeconds`. Anything playing is
// silenced first; the source must be a plain URI (Deezer MP3, demo WAV) —
// there is no provisioning path through a WebView.
export function playSource(nextUri: string, startSeconds = 0): void {
  const shared = ensure();
  const start = Math.max(0, startSeconds);
  if (uri !== nextUri) {
    uri = nextUri;
    state = { ...state, uri, playing: true, currentTime: 0, isLoaded: false };
    shared.replace(nextUri);
    pendingStart = start;
    emit();
    return;
  }
  pendingStart = null;
  if (start > 0) {
    void shared.seekTo(start).then(() => shared.play());
    return;
  }
  shared.play();
}

export function pausePlayback(): void {
  if (player) player.pause();
}

export function resumePlayback(): void {
  const shared = ensure();
  if (uri !== null) shared.play();
}

export function stopPlayback(): void {
  if (!player) return;
  player.pause();
  state = { ...state, playing: false, currentTime: 0 };
  emit();
}

export function seekPlayback(seconds: number): void {
  const shared = ensure();
  if (uri === null) return;
  void shared.seekTo(Math.max(0, seconds));
}

export function replayPlayback(): void {
  if (uri !== null) playSource(uri, 0);
}
