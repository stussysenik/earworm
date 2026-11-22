import { createClient } from '@libsql/client';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import * as schema from './schema';

export type Database = LibSQLDatabase<typeof schema>;

export function createLocalClient(path: string): Database {
  return drizzle(createClient({ url: `file:${path}` }), { schema });
}

export function createRemoteClient(url: string, authToken: string): Database {
  return drizzle(createClient({ url, authToken }), { schema });
}
