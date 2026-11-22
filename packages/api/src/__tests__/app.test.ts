import { describe, expect, it } from 'vitest';
import { app } from '../app';

describe('health route', () => {
  it('returns the exact health payload', async () => {
    const response = await app.request('/health');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok', service: 'earworm' });
  });

  it('returns 404 for an unregistered path', async () => {
    const response = await app.request('/not-a-route');
    expect(response.status).toBe(404);
  });
});

describe('sync route', () => {
  it('refuses to sync without credentials', async () => {
    const saved = {
      url: process.env.TURSO_DATABASE_URL,
      token: process.env.TURSO_AUTH_TOKEN,
      path: process.env.EARWORM_DB_PATH,
    };
    delete process.env.TURSO_DATABASE_URL;
    delete process.env.TURSO_AUTH_TOKEN;
    delete process.env.EARWORM_DB_PATH;
    try {
      const response = await app.request('/sync/push', { method: 'POST' });
      expect(response.status).toBe(503);
      expect(await response.json()).toEqual({
        error: 'sync unavailable',
        reason: 'credentials or local path absent',
      });
    } finally {
      if (saved.url) process.env.TURSO_DATABASE_URL = saved.url;
      if (saved.token) process.env.TURSO_AUTH_TOKEN = saved.token;
      if (saved.path) process.env.EARWORM_DB_PATH = saved.path;
    }
  });
});
