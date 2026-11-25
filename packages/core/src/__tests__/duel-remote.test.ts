import { describe, expect, it } from 'vitest';
import { createRemoteDuelTransport } from '../index';

const room = {
  code: 'ROOM1',
  prompts: [{ id: 'p0', trackId: 't0', choiceIds: ['t0', 'x0'], answerId: 't0' }],
  players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }],
  answers: [],
  scores: { a: 0, b: 0 },
  finished: false,
};

describe('remote duel transport', () => {
  it('posts rooms and answers to the configured base URL', async () => {
    const calls: Array<{ url: string; method: string }> = [];
    const stub = (async (url: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(url), method: init?.method ?? 'GET' });
      return new Response(JSON.stringify(room), { status: 200 });
    }) as typeof fetch;
    const transport = createRemoteDuelTransport('https://example.test/', stub);

    await transport.create({ code: 'ROOM1', prompts: room.prompts, players: room.players });
    await transport.answer('ROOM1', { promptId: 'p0', playerId: 'a', choiceId: 't0' });

    expect(calls).toEqual([
      { url: 'https://example.test/duel/create', method: 'POST' },
      { url: 'https://example.test/duel/ROOM1/answer', method: 'POST' },
    ]);
  });

  it('throws on a rejected room instead of returning a fake state', async () => {
    const stub = (async () => new Response('nope', { status: 404 })) as typeof fetch;
    const transport = createRemoteDuelTransport('https://example.test', stub);
    await expect(
      transport.answer('MISSING', { promptId: 'p0', playerId: 'a', choiceId: 't0' }),
    ).rejects.toThrow('duel request failed');
  });
});
