import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { openDb } from './db.js';

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT ?? 8080);
const dbPath = resolve(appRoot, process.env.DB_PATH ?? 'data/todo.db');

mkdirSync(dirname(dbPath), { recursive: true });
const db = openDb(dbPath);
const server = createApp({ db }).listen(port, () => {
  console.log(`todo-api listening on port ${port}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
