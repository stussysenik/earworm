import { describe, expect, it } from 'vitest';
import { createLocalDuelTransport } from '../index';

const prompts = [
  { id: 'p0', trackId: 't0', choiceIds: ['t0', 'x0'], answerId: 't0' },
  { id: 'p1', trackId: 't1', choiceIds: ['t1', 'x1'], answerId: 't1' },
];
const players = [
  { id: 'a', name: 'A' },
  { id: 'b', name: 'B' },
];

describe('local duel transport', () => {
  it('creates a room and reports answers to subscribers', async () => {
    const transport = createLocalDuelTransport();
    const seen: number[] = [];
    const room = await transport.create({ code: 'ROOM1', prompts, players, seed: 'night' });
    const unsubscribe = transport.subscribe('ROOM1', (state) => seen.push(state.answers.length));

    const updated = await transport.answer('ROOM1', {
      promptId: room.prompts[0].id,
      playerId: 'a',
      choiceId: room.prompts[0].answerId,
    });

    expect(updated.answers).toHaveLength(1);
    expect(seen).toEqual([1]);
    unsubscribe();
  });

  it('keeps rooms separate and ignores unknown codes', async () => {
    const transport = createLocalDuelTransport();
    await transport.create({ code: 'ONE', prompts, players });
    await transport.create({ code: 'TWO', prompts, players });
    expect((await transport.answer('MISSING', {
      promptId: 'p0',
      playerId: 'a',
      choiceId: 't0',
    })).answers).toHaveLength(0);
  });
});
