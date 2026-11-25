// Online duel rooms. In-memory by design: no account, no hosted database, no
// credit spend. Rooms disappear on restart; the core rules stay the same.

import { Hono } from 'hono';
import {
  answerDuel,
  createDuel,
  type DuelPlayer,
  type DuelPrompt,
  type DuelState,
} from '@earworm/core';

const rooms = new Map<string, DuelState>();
const MAX_PROMPTS = 100;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

function parsePrompts(value: unknown): DuelPrompt[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_PROMPTS) return null;
  const prompts: DuelPrompt[] = [];
  for (const raw of value) {
    if (!isRecord(raw)) return null;
    const { id, trackId, choiceIds, answerId } = raw;
    if (
      typeof id !== 'string' ||
      typeof trackId !== 'string' ||
      typeof answerId !== 'string' ||
      !Array.isArray(choiceIds) ||
      choiceIds.length < 2 ||
      !choiceIds.every((choice) => typeof choice === 'string') ||
      !choiceIds.includes(answerId)
    ) {
      return null;
    }
    prompts.push({ id, trackId, choiceIds: choiceIds as string[], answerId });
  }
  return new Set(prompts.map((p) => p.id)).size === prompts.length ? prompts : null;
}

function parsePlayers(value: unknown): DuelPlayer[] | null {
  if (!Array.isArray(value) || value.length !== 2) return null;
  const players: DuelPlayer[] = [];
  for (const raw of value) {
    if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.name !== 'string') return null;
    players.push({ id: raw.id, name: raw.name });
  }
  return new Set(players.map((p) => p.id)).size === 2 ? players : null;
}

export const duel = new Hono()
  .post('/create', async (context) => {
    let body: unknown;
    try {
      body = await context.req.json();
    } catch {
      return context.json({ error: 'invalid body' }, 400);
    }
    if (!isRecord(body)) return context.json({ error: 'invalid body' }, 400);
    const { code, seed, prompts, players } = body;
    if (typeof code !== 'string' || !/^[A-Z0-9]{4,12}$/.test(code)) {
      return context.json({ error: 'invalid code' }, 400);
    }
    const parsedPrompts = parsePrompts(prompts);
    const parsedPlayers = parsePlayers(players);
    if (!parsedPrompts || !parsedPlayers) return context.json({ error: 'invalid room' }, 400);
    const state = createDuel({
      code,
      prompts: parsedPrompts,
      players: parsedPlayers,
      seed: typeof seed === 'string' ? seed : undefined,
    });
    rooms.set(code, state);
    return context.json(state, 201);
  })
  .get('/:code', (context) => {
    const state = rooms.get(context.req.param('code'));
    return state ? context.json(state) : context.json({ error: 'room not found' }, 404);
  })
  .post('/:code/answer', async (context) => {
    const state = rooms.get(context.req.param('code'));
    if (!state) return context.json({ error: 'room not found' }, 404);
    let body: unknown;
    try {
      body = await context.req.json();
    } catch {
      return context.json({ error: 'invalid body' }, 400);
    }
    if (
      !isRecord(body) ||
      typeof body.promptId !== 'string' ||
      typeof body.playerId !== 'string' ||
      typeof body.choiceId !== 'string'
    ) {
      return context.json({ error: 'invalid answer' }, 400);
    }
    const next = answerDuel(state, {
      promptId: body.promptId,
      playerId: body.playerId,
      choiceId: body.choiceId,
    });
    if (next === state) return context.json(state);
    rooms.set(state.code, next);
    return context.json(next);
  });
