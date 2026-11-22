import { createLocalClient, pushSnapshot, replicaFromEnv } from '@earworm/db';
import { Hono } from 'hono';

export const sync = new Hono().post('/push', async (context) => {
  const replica = replicaFromEnv();
  const localPath = process.env.EARWORM_DB_PATH;
  if (!replica || !localPath) {
    return context.json(
      { error: 'sync unavailable', reason: 'credentials or local path absent' },
      503,
    );
  }
  const result = await pushSnapshot(createLocalClient(localPath), replica);
  return context.json(result);
});
