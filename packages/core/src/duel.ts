// Deterministic duel rules. No clock, no network, no React — both transports
// (hot-seat and online) drive this same reducer.

import { shuffle } from './queue';

export interface DuelPrompt {
  id: string;
  trackId: string;
  choiceIds: string[];
  answerId: string;
}

export interface DuelPlayer {
  id: string;
  name: string;
}

export interface DuelAnswer {
  promptId: string;
  playerId: string;
  choiceId: string;
}

export interface DuelState {
  code: string;
  prompts: DuelPrompt[];
  players: DuelPlayer[];
  answers: DuelAnswer[];
  scores: Record<string, number>;
  finished: boolean;
}

// FNV-1a seed into xorshift32: same seed, same deal on every device.
export function seededRandom(seed: string): () => number {
  let state = 2166136261;
  for (const char of seed) {
    state ^= char.charCodeAt(0);
    state = Math.imul(state, 16777619);
  }
  state |= 0;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state |= 0;
    return (state >>> 0) / 4294967296;
  };
}

export function createDuel(input: {
  code: string;
  prompts: readonly DuelPrompt[];
  players: readonly DuelPlayer[];
  seed?: string;
}): DuelState {
  const players = [...input.players];
  return {
    code: input.code,
    prompts: shuffle(input.prompts, seededRandom(input.seed ?? input.code)),
    players,
    answers: [],
    scores: Object.fromEntries(players.map((player) => [player.id, 0])),
    finished: false,
  };
}

export function answerDuel(state: DuelState, answer: DuelAnswer): DuelState {
  const prompt = state.prompts.find((item) => item.id === answer.promptId);
  const player = state.players.find((item) => item.id === answer.playerId);
  if (!prompt || !player) return state;
  if (state.answers.some((a) => a.promptId === answer.promptId && a.playerId === answer.playerId)) {
    return state;
  }
  const firstCorrect = !state.answers.some(
    (a) => a.promptId === answer.promptId && a.choiceId === prompt.answerId,
  );
  const points = answer.choiceId === prompt.answerId ? (firstCorrect ? 2 : 1) : 0;
  const answers = [...state.answers, answer];
  return {
    ...state,
    answers,
    scores: { ...state.scores, [player.id]: (state.scores[player.id] ?? 0) + points },
    finished: answers.length === state.prompts.length * state.players.length,
  };
}

export function duelProgress(state: DuelState): { answered: number; total: number } {
  return {
    answered: state.answers.length,
    total: state.prompts.length * state.players.length,
  };
}

// null while the duel is live; 'draw' or a player id once every card is done.
export function duelWinner(state: DuelState): string | 'draw' | null {
  if (!state.finished) return null;
  const ranked = [...state.players].sort((a, b) => (state.scores[b.id] ?? 0) - (state.scores[a.id] ?? 0));
  if (ranked.length < 2 || (state.scores[ranked[0].id] ?? 0) === (state.scores[ranked[1].id] ?? 0)) {
    return 'draw';
  }
  return ranked[0].id;
}
