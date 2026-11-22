import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { pullSnapshot, pushSnapshot, replicaFromEnv, syncedTableNames } from '../sync';

function stubDatabase(rows: unknown[], writes: unknown[][]): Database {
  return {
    select: () => ({ from: () => Promise.resolve(rows) }),
    insert: () => ({
      values: (values: unknown[]) => ({
        onConflictDoNothing: () => {
          writes.push(values);
          return Promise.resolve();
        },
      }),
    }),
  } as unknown as Database;
}

describe('opt-in Turso sync', () => {
  it('creates no replica without credentials', () => {
    expect(replicaFromEnv({})).toBeNull();
    expect(replicaFromEnv({ TURSO_DATABASE_URL: 'libsql://example.turso.io' })).toBeNull();
    expect(replicaFromEnv({ TURSO_AUTH_TOKEN: 'token' })).toBeNull();
  });

  it('pushes rows only when called', async () => {
    const writes: unknown[][] = [];
    const local = stubDatabase([{ track_id: 't1' }], []);
    const replica = stubDatabase([], writes);
    expect(await pushSnapshot(local, replica)).toEqual({ rows: syncedTableNames().length });
    expect(writes.length).toBe(syncedTableNames().length);
  });

  it('pulls rows only when called', async () => {
    const writes: unknown[][] = [];
    const local = stubDatabase([], writes);
    const replica = stubDatabase([{ key: 'k', value: 'v' }], []);
    expect(await pullSnapshot(replica, local)).toEqual({ rows: syncedTableNames().length });
    expect(writes.length).toBe(syncedTableNames().length);
  });
});
