import { describe, expect, it } from 'vitest';
import { api } from '../../app/api/[[...route]]/route';

describe('web API mount', () => {
  it('serves the Hono health route under /api', async () => {
    const response = await api.request('/api/health');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok', service: 'earworm' });
  });

  it('does not serve the health route without the prefix', async () => {
    const response = await api.request('/health');
    expect(response.status).toBe(404);
  });
});
