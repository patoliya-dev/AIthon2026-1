---
name: coding-standards
description: The team's stack, folder layout, coding conventions and test commands for apps under projects/. Read before designing, writing, testing or reviewing any app code, and whenever an OpenSpec design or task touches projects/.
---

# Coding standards

These rules apply to every app under `projects/`. When a ticket conflicts with this file, the ticket wins. Record the deviation in `design.md`.

## Stack

| Concern | Choice |
|---|---|
| Runtime | Node.js 22.13 or later (ES modules, `"type": "module"`) |
| HTTP | Express 5 |
| Storage | Built-in `node:sqlite` (`DatabaseSync`), one file on disk, no separate server |
| Tests | Vitest + Supertest |
| Lint/format | None enforced. Follow the style below. |

Do not add an ORM, a build step, TypeScript, or a dependency that needs a native compiler. `npm install` from a fresh clone must work on any machine with Node 22.

## App layout

The todo app lives in `projects/todo-api/`. A new app uses the same shape under its own folder.

```
projects/todo-api/
├── package.json          # scripts: start, test; engines.node >=22.13
├── README.md             # how to install, start (port 8080) and test
├── src/
│   ├── server.js         # entry point: opens the DB, listens on PORT (default 8080)
│   ├── app.js            # createApp({ db }) → Express app. No listen(), no globals.
│   ├── db.js             # openDb(path) → DatabaseSync. Creates tables if missing.
│   ├── errors.js         # HttpError(status, message) + error middleware
│   ├── validation.js     # pure functions that return a value or throw HttpError(400, ...)
│   ├── routes/           # one router per resource: thin; parse → call service → respond
│   └── services/         # business rules and SQL; no req/res objects here
├── data/                 # SQLite file at runtime (git-ignored)
└── tests/
    ├── helpers.js        # makeApp() → { app, db } on an in-memory DB
    └── *.test.js         # one file per resource or ticket
```

## Conventions

- **Dependency injection:** `createApp({ db })` takes the database. Tests pass `openDb(':memory:')`, and `server.js` passes `openDb(process.env.DB_PATH ?? 'data/todo.db')`. Create `data/` if it is missing.
- **Errors:** every error response is `{"error": "<message>"}`. Throw `new HttpError(status, message)`. One error middleware turns it into the response. Unknown errors return 500 `{"error": "Internal server error"}` and are logged, never leaked.
- **Invalid JSON:** the error middleware maps Express's JSON parse error (`err.type === 'entity.parse.failed'`) to 400 `{"error": "Invalid request body"}`. A body that parses but is not a JSON object (array, string, number, null) is also an invalid request body.
- **Exact messages:** copy the ticket's error strings into one `messages` object in `errors.js`, and import them in code and tests. Never retype a message.
- **SQL:** prepared statements with `?` placeholders only, never string-built SQL. Turn on `PRAGMA foreign_keys = ON`. Wrap multi-step writes in a transaction (`BEGIN` / `COMMIT` / `ROLLBACK`).
- **Ids:** SQLite `INTEGER PRIMARY KEY`, returned to clients as strings (`"1"`). Route params are compared as strings.
- **Timestamps:** UTC ISO 8601 without milliseconds, `2026-12-26T05:00:00Z`: `new Date().toISOString().replace(/\.\d{3}Z$/, 'Z')`.
- **Dates (`YYYY-MM-DD`):** must match the regex *and* be a real calendar date (reject `2026-02-30`).
- **Blank strings:** trim before checking required text. A value made only of spaces counts as empty.
- **Responses:** shape every resource with one serializer per resource (e.g. `toTodoJson(row, subtasks)`), so every endpoint returns identical fields in the same order.
- **Status codes:** 201 for creates, 204 with no body for deletes, 200 otherwise.
- **Unknown request fields** are ignored unless the spec says otherwise.
- **Style:** small functions, `const` by default, early returns, no commented-out code, no `console.log` outside `server.js` and the error middleware.
- **Security:** validate every input at the route boundary. Use parameterized SQL. Set `express.json({ limit: '100kb' })`. Never log request bodies or secrets. Send no stack traces in responses.

## Tests

- Run from the app folder: `npm test` (`vitest run`). It must exit 0 with no skipped or `.only` tests.
- Each test builds a fresh app on `:memory:` via `tests/helpers.js`. Tests do not share state or depend on order.
- Name acceptance tests after their criterion: `describe('AC3 - PATCH changes only the fields sent', ...)`. A ticket's tests go in a file named after the ticket, e.g. `tests/proj-123.test.js`. Earlier tickets' tests stay where they are.
- Assert exact status codes, exact error strings (imported from `messages`) and full response shapes, including field order where the ticket gives an example.
- Test persistence by opening a temp-file DB, writing, closing, reopening and reading back. Use `os.tmpdir()` and clean up afterwards.
- Never delete or weaken an existing test to make a change pass. If a MODIFIED requirement changes old behaviour, update that test and add a comment naming the requirement.

## Commands (from `projects/todo-api/`)

| What | Command |
|---|---|
| Install | `npm install` |
| Start on port 8080 | `npm start` (`node src/server.js`; `PORT` overrides) |
| Run all tests | `npm test` |
| Run one file | `npx vitest run tests/<file>.test.js` |
| Fresh clone, one line | `npm install && npm start` |

`package.json` sets `"start": "node --disable-warning=ExperimentalWarning src/server.js"`, so the `node:sqlite` experimental warning stays out of logs.
