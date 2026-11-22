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
