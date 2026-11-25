import { describe, expect, it } from 'vitest';
import { app } from '../app';

const body = {
  code: 'ROOM1',
  seed: 'night',
  prompts: [
    { id: 'p0', trackId: 't0', choiceIds: ['t0', 'x0'], answerId: 't0' },
  ],
  players: [
    { id: 'a', name: 'A' },
    { id: 'b', name: 'B' },
  ],
};

describe('duel route', () => {
  it('creates a room and accepts an answer', async () => {
    const created = await app.request('/duel/create', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    expect(created.status).toBe(201);
    const room = await created.json();
    expect(room.code).toBe('ROOM1');

    const answered = await app.request('/duel/ROOM1/answer', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ promptId: 'p0', playerId: 'a', choiceId: 't0' }),
    });
    expect(answered.status).toBe(200);
    expect((await answered.json()).scores).toEqual({ a: 2, b: 0 });
  });

  it('refuses malformed rooms and unknown codes', async () => {
    const bad = await app.request('/duel/create', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code: 'X', prompts: 'nope', players: [] }),
    });
    expect(bad.status).toBe(400);

    const missing = await app.request('/duel/NOPE');
    expect(missing.status).toBe(404);
  });
});
