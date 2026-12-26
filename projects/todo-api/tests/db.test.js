import { describe, expect, it } from 'vitest';
import { openDb } from '../src/db.js';

const tableNames = (db) => db
  .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
  .all()
  .map((row) => row.name);

describe('openDb', () => {
  it('creates the tables on separate in-memory databases', () => {
    const first = openDb(':memory:');
    const second = openDb(':memory:');
    expect(tableNames(first)).toEqual(['categories', 'subtasks', 'todos']);
    expect(tableNames(second)).toEqual(['categories', 'subtasks', 'todos']);
  });

  it('turns on foreign keys', () => {
    const db = openDb(':memory:');
    expect(db.prepare('PRAGMA foreign_keys').get().foreign_keys).toBe(1);
  });
});
