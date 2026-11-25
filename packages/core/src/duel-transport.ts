// One contract for both multiplayer transports. The hot-seat app and the
// online client call the same methods; only the implementation differs.

import {
  answerDuel,
  createDuel,
  type DuelAnswer,
  type DuelPlayer,
  type DuelPrompt,
  type DuelState,
} from './duel';

export interface DuelTransport {
  create(input: {
    code: string;
    prompts: readonly DuelPrompt[];
    players: readonly DuelPlayer[];
    seed?: string;
  }): Promise<DuelState>;
  answer(code: string, answer: DuelAnswer): Promise<DuelState>;
  subscribe(code: string, listener: (state: DuelState) => void): () => void;
}

// In-memory rooms for one device. Online implementation lives in packages/api.
export function createLocalDuelTransport(): DuelTransport {
  const rooms = new Map<string, DuelState>();
  const listeners = new Map<string, Set<(state: DuelState) => void>>();
  const publish = (code: string, state: DuelState) => {
    for (const listener of listeners.get(code) ?? []) listener(state);
  };

  return {
    async create(input) {
      const state = createDuel(input);
      rooms.set(input.code, state);
      publish(input.code, state);
      return state;
    },
    async answer(code, answer) {
      const state = rooms.get(code);
      if (!state) return createDuel({ code, prompts: [], players: [] });
      const next = answerDuel(state, answer);
      rooms.set(code, next);
      if (next !== state) publish(code, next);
      return next;
    },
    subscribe(code, listener) {
      const set = listeners.get(code) ?? new Set();
      set.add(listener);
      listeners.set(code, set);
      return () => set.delete(listener);
    },
  };
}

// HTTP transport for the Hono room API. Polling is the whole subscription:
// no WebSocket server, no account, no hosted service required to develop it.
export function createRemoteDuelTransport(
  baseUrl: string,
  fetcher: typeof fetch = fetch,
): DuelTransport {
  const root = baseUrl.replace(/\/$/, '');
  const request = async (path: string, body?: unknown): Promise<DuelState> => {
    const response = await fetcher(`${root}${path}`, {
      method: body === undefined ? 'GET' : 'POST',
      headers: body === undefined ? undefined : { 'content-type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`duel request failed: ${response.status}`);
    return (await response.json()) as DuelState;
  };

  return {
    create: (input) => request('/duel/create', input),
    answer: (code, answer) =>
      request(`/duel/${encodeURIComponent(code)}/answer`, answer),
    subscribe: (code, listener) => {
      const timer = setInterval(() => {
        void request(`/duel/${encodeURIComponent(code)}`)
          .then(listener)
          .catch(() => undefined);
      }, 2000);
      return () => clearInterval(timer);
    },
  };
}
