import { describe, expect, it } from 'vitest';
import {
  answerDuel,
  createDuel,
  duelProgress,
  duelWinner,
  seededRandom,
} from '../index';

const prompts = Array.from({ length: 8 }, (_, i) => ({
  id: `p${i}`,
  trackId: `t${i}`,
  choiceIds: [`t${i}`, `x${i}`, `y${i}`],
  answerId: `t${i}`,
}));
const players = [
  { id: 'a', name: 'A' },
  { id: 'b', name: 'B' },
];

describe('duel core', () => {
  it('deals the same prompts in the same order for a given seed', () => {
    const one = createDuel({ code: 'DUEL', prompts, players, seed: 'night' });
    const two = createDuel({ code: 'DUEL', prompts, players, seed: 'night' });
    expect(one.prompts.map((p) => p.id)).toEqual(two.prompts.map((p) => p.id));
    expect(seededRandom('night')()).toBe(seededRandom('night')());
  });

  it('scores a correct answer and ignores a second answer to one prompt', () => {
    const start = createDuel({ code: 'DUEL', prompts, players, seed: 'night' });
    const first = answerDuel(start, { promptId: 'p0', playerId: 'a', choiceId: 't0' });
    const again = answerDuel(first, { promptId: 'p0', playerId: 'a', choiceId: 'x0' });
    expect(first.scores.a).toBe(2);
    expect(again.scores.a).toBe(2);
    expect(again.answers).toHaveLength(1);
    expect(start.answers).toHaveLength(0);
  });

  it('gives the first correct answer one bonus point', () => {
    const start = createDuel({ code: 'DUEL', prompts, players, seed: 'night' });
    const a = answerDuel(start, { promptId: 'p0', playerId: 'a', choiceId: 't0' });
    const b = answerDuel(a, { promptId: 'p0', playerId: 'b', choiceId: 't0' });
    expect(b.scores).toEqual({ a: 2, b: 1 });
  });

  it('reports progress and a winner only after every prompt is answered by both', () => {
    let state = createDuel({ code: 'DUEL', prompts, players, seed: 'night' });
    expect(duelWinner(state)).toBeNull();
    for (const [index, prompt] of state.prompts.entries()) {
      const first = index % 2 === 0 ? 'a' : 'b';
      const second = first === 'a' ? 'b' : 'a';
      for (const playerId of [first, second]) {
        state = answerDuel(state, {
          promptId: prompt.id,
          playerId,
          choiceId: prompt.answerId,
        });
      }
    }
    expect(duelProgress(state)).toEqual({ answered: 16, total: 16 });
    expect(duelWinner(state)).toBe('draw');
  });
});
