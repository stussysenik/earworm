import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { getTableConfig, type SQLiteTable } from 'drizzle-orm/sqlite-core';
import { describe, expect, it } from 'vitest';
import { createLocalClient, createRemoteClient } from '../client';
import * as schema from '../schema';

const ddlPath = fileURLToPath(new URL('../../../../apps/mobile/src/lib/db.ts', import.meta.url));
const ddl = readFileSync(ddlPath, 'utf8');

function ddlTables(source: string): Map<string, string[]> {
  const result = new Map<string, string[]>();
  const create = /CREATE TABLE IF NOT EXISTS (\w+) \(([\s\S]*?)\);/g;
  for (const match of source.matchAll(create)) {
    const columns = match[2]
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .filter((line) => !/^PRIMARY KEY/i.test(line))
      .flatMap((line) => line.split(','))
      .map((column) => column.trim())
      .filter(Boolean)
      .map((column) => column.split(/\s+/)[0].toLowerCase())
      .sort();
    result.set(match[1], columns);
  }
  return result;
}

describe('schema parity with the mobile DDL', () => {
  it('mirrors every table with the same columns', () => {
    const expected = ddlTables(ddl);
    const actual = new Map(
      Object.values(schema).map((table) => {
        const config = getTableConfig(table as SQLiteTable);
        return [config.name, config.columns.map((column) => column.name).sort()] as const;
      }),
    );

    expect([...actual.keys()].sort()).toEqual([...expected.keys()].sort());
    for (const [name, columns] of actual) {
      expect(columns, `${name} columns`).toEqual([...(expected.get(name) ?? [])].sort());
    }
  });
});

describe('client factories', () => {
  it('creates a local client with a select method', () => {
    expect(typeof createLocalClient(':memory:').select).toBe('function');
  });

  it('creates a remote client without connecting', () => {
    const db = createRemoteClient('libsql://example.turso.io', 'test-token');
    expect(typeof db.select).toBe('function');
  });
});
