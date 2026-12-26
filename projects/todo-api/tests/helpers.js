import { createApp } from '../src/app.js';
import { openDb } from '../src/db.js';

export function makeApp(path = ':memory:') {
  const db = openDb(path);
  return { app: createApp({ db }), db };
}
