import { getTableConfig, type SQLiteTable } from 'drizzle-orm/sqlite-core';
import { createRemoteClient, type Database } from './client';
import * as schema from './schema';

export const SYNC_TABLES = Object.values(schema) as SQLiteTable[];

export function replicaFromEnv(env: NodeJS.ProcessEnv = process.env): Database | null {
  const url = env.TURSO_DATABASE_URL;
  const token = env.TURSO_AUTH_TOKEN;
  return url && token ? createRemoteClient(url, token) : null;
}

export async function pushSnapshot(local: Database, replica: Database): Promise<{ rows: number }> {
  let rows = 0;
  for (const table of SYNC_TABLES) {
    const records = await local.select().from(table);
    if (records.length === 0) continue;
    await replica.insert(table).values(records as never[]).onConflictDoNothing();
    rows += records.length;
  }
  return { rows };
}

export async function pullSnapshot(replica: Database, local: Database): Promise<{ rows: number }> {
  let rows = 0;
  for (const table of SYNC_TABLES) {
    const records = await replica.select().from(table);
    if (records.length === 0) continue;
    await local.insert(table).values(records as never[]).onConflictDoNothing();
    rows += records.length;
  }
  return { rows };
}

export function syncedTableNames(): string[] {
  return SYNC_TABLES.map((table) => getTableConfig(table).name);
}
