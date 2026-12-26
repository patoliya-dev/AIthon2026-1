# Design

## Context

Greenfield: there is no `projects/` folder and no spec in `openspec/specs/`. See proposal.md (Why) for motivation and the specs in this change for behaviour. The app follows `.claude/skills/coding-standards/SKILL.md` with no deviations.

## Goals / Non-Goals

**Goals:**
- A small, dependency-light app in `projects/todo-api/` that matches the coding-standards layout exactly, so later tickets can extend it.
- All ticket error strings in one `messages` object, shared by code and tests.
- Testable without a running server: `createApp({ db })` with an in-memory DB.

**Non-Goals:**
- Migrations framework (tables are created if missing; later tickets add columns with `ALTER TABLE` when needed).
- Concurrency beyond a single Node process.

## Decisions

### Stack and layout
Node.js 22.13+, ES modules, Express 5, `node:sqlite` `DatabaseSync`, Vitest + Supertest, exactly as in coding-standards. Files: `src/server.js`, `src/app.js`, `src/db.js`, `src/errors.js`, `src/validation.js`, `src/routes/{categories,todos,subtasks}.js`, `src/services/{categories,todos,subtasks}.js`, `tests/helpers.js`, `tests/kan-6.test.js` (persistence test may live in the same file). `data/` and `node_modules/` are git-ignored via `projects/todo-api/.gitignore`.
- Alternative considered: a JSON file store. Rejected: coding-standards picks SQLite, and transactions make the cascade delete and the business rules simple.

### Schema
```
categories(id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE)
todos(id INTEGER PRIMARY KEY AUTOINCREMENT, title TEXT NOT NULL, description TEXT,
      status TEXT NOT NULL, priority TEXT NOT NULL, due_date TEXT,
      category_id INTEGER REFERENCES categories(id), created_at TEXT NOT NULL, updated_at TEXT NOT NULL)
subtasks(id INTEGER PRIMARY KEY AUTOINCREMENT, todo_id INTEGER NOT NULL REFERENCES todos(id) ON DELETE CASCADE,
         title TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0)
```
- `AUTOINCREMENT` so ids are never reused after a delete (spec: Ids).
- `name_key` = trimmed name lower-cased with `toLowerCase()`; the UNIQUE index enforces case-insensitive uniqueness. The service checks first and returns `409 Category already exists`; the constraint is a safety net. Alternative: `COLLATE NOCASE`, rejected because it only folds ASCII.
- `category_id` has no `ON DELETE` action (defaults to restrict with `foreign_keys = ON`); the service checks usage first and returns `409 Category is in use`.
- `ON DELETE CASCADE` on subtasks implements "DELETE /todos/{id} also deletes its subtasks". Requires `PRAGMA foreign_keys = ON` per connection in `openDb`.
- Ordering: `ORDER BY id` gives creation order for categories, todos and subtasks.

### Request handling
- `express.json({ limit: '100kb' })`; error middleware maps `entity.parse.failed` to `400 Invalid request body`. A small middleware after the parser rejects a parsed body that is not a plain object (array, string, number, null) with the same message, and sets `req.body = {}` when there is no body.
- Routes resolve path resources first (404), then call pure validators in `validation.js` in the order fixed by the specs (title, status, priority, dueDate, categoryId; for subtasks title, done), then the service applies business rules (409). This gives the precedence in the "Validation order" requirements.
- Path ids are matched as strings against `^[1-9]\d*$`; anything else is a 404 for that resource without hitting the DB.
- `categoryId` input: accept a number or string, convert with `String(value)`, require `^[1-9]\d*$` and an existing row, else `400 Category does not exist`. Booleans/objects also give that message.
- PATCH builds the update from `Object.hasOwn(body, field)` checks so only sent fields change; `updated_at` is always set.

### Business rules (services)
- Todo PATCH to `DONE`: inside a transaction, count subtasks with `done = 0`; if > 0 throw `409 Complete all subtasks first`.
- Subtask POST: if todo status is `DONE`, throw `409 Todo is already done`.
- Subtask PATCH with `done: false` where the subtask is currently done and the todo is `DONE`: throw `409 Todo is already done`. (A DONE todo cannot hold an undone subtask, so any `done: false` on a DONE todo is effectively a reopen.)
- Every subtask write also updates the parent's `updated_at`, in the same transaction.

### Serialization
One serializer per resource: `toCategoryJson(row)` -> `{id, name}`; `toSubtaskJson(row)` -> `{id, title, done}` with `done` as boolean; `toTodoJson(row, subtasks)` with the key order from the ticket example. Ids converted with `String()`. `GET /todos` loads all subtasks in one query and groups them by `todo_id` to avoid N+1 queries.

### Timestamps
`new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')`. Tests that check `updatedAt` moves forward use Vitest fake timers (`vi.setSystemTime`) instead of sleeping.

### Server
`server.js` reads `PORT` (default 8080) and `DB_PATH` (default `data/todo.db`, resolved relative to the app folder), creates `data/` if missing, opens the DB, listens. `package.json` start script: `node --disable-warning=ExperimentalWarning src/server.js`; `engines.node: ">=22.13"`.

## Existing tests affected

None. This is the first change and no tests exist yet.

## Risks / Trade-offs

- [`node:sqlite` is marked experimental in Node 22] -> It is the team standard; the start script hides the warning; `engines` pins the minimum version.
- [Character length of titles with emoji or combining marks] -> Count code points (`[...str].length`), recorded as an assumption in the proposal.
- [Timestamp precision is one second, so two quick writes can share an `updatedAt`] -> Tests use fake timers; the ticket format has no milliseconds.
- [Validation order is our choice, not the ticket's] -> Recorded in proposal Assumptions and pinned by scenarios so it stays stable.
