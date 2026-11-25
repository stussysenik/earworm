// Duel prompts come from the device library; no account and no network needed
// to deal a fair quiz. Labels stay in the screen, ids stay in the core state.
import type { DuelPrompt } from '@earworm/core';
import { stableHash } from './hash';

export interface DuelTrack {
  track_id: string;
  title: string;
  artist: string;
}

// Four choices per question: the answer plus three real tracks. Deterministic
// given the library order, so both devices can deal the same quiz from a code.
export function buildDuelPrompts(tracks: readonly DuelTrack[], count = 8): DuelPrompt[] {
  if (tracks.length < 4) return [];
  const size = Math.min(count, tracks.length);
  return Array.from({ length: size }, (_, index) => {
    const answer = tracks[stableHash(`duel:${index}:${tracks.length}`) % tracks.length];
    const choiceIds = new Set<string>([answer.track_id]);
    let cursor = (stableHash(`${answer.track_id}:choices`) + index) % tracks.length;
    while (choiceIds.size < Math.min(4, tracks.length)) {
      choiceIds.add(tracks[cursor].track_id);
      cursor = (cursor + 1) % tracks.length;
    }
    return {
      id: `q${index}`,
      trackId: answer.track_id,
      choiceIds: [...choiceIds],
      answerId: answer.track_id,
    };
  });
}
