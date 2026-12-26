# Tasks

## 1. App scaffold (developer)

- [x] 1.1 Create `projects/todo-api/package.json` (`"type": "module"`, `engines.node >=22.13`, scripts `start` = `node --disable-warning=ExperimentalWarning src/server.js` and `test` = `vitest run`, deps `express@5`, devDeps `vitest`, `supertest`) and `.gitignore` (`node_modules/`, `data/`); verify `npm install` succeeds from a clean folder
- [x] 1.2 Add `src/errors.js` with `HttpError`, the `messages` object holding every ticket error string verbatim (plus `Not found` and `Internal server error`), and the error middleware (parse errors -> `Invalid request body`, unknown errors -> 500 logged); verify with a unit test that each message string matches the ticket exactly
- [x] 1.3 Add `src/db.js` `openDb(path)` that enables `PRAGMA foreign_keys = ON` and creates the `categories`, `todos`, `subtasks` tables from design.md if missing; verify opening `:memory:` twice works and tables exist
- [x] 1.4 Add `src/app.js` `createApp({ db })` with `express.json({ limit: '100kb' })`, the non-object body guard, routers, 404 fallback and error middleware; add `src/server.js` (PORT default 8080, DB_PATH default `data/todo.db`, creates `data/`); add `tests/helpers.js` `makeApp()`; verify `npm start` listens on 8080 and a test for malformed JSON, array body and unknown route passes

## 2. Validation (developer)

- [x] 2.1 Implement pure validators in `src/validation.js`: title (trim, required, max 100 code points), status, priority, dueDate (regex + real calendar date), description (string or null), categoryId format, subtask done (boolean), path id format; verify with unit tests covering each boundary in the specs (100 vs 101 chars, `2026-02-30`, `2028-02-29`, lower-case status, null values)

## 3. Categories (developer)

- [x] 3.1 Implement `src/services/categories.js` and `src/routes/categories.js` for POST, GET and DELETE with trimmed names, case-insensitive uniqueness, `404 Category not found` and `409 Category is in use`; verify with tests for every scenario in `specs/categories/spec.md`

## 4. Todos (developer)

- [x] 4.1 Implement `toTodoJson` / `toSubtaskJson` serializers with the ticket key order, and `src/services/todos.js` + `src/routes/todos.js` for POST, GET list, GET one and DELETE (cascade to subtasks), with defaults and validation order; verify with tests for the create, defaults, validation, list, get and delete scenarios in `specs/todos/spec.md`
- [x] 4.2 Implement PATCH /todos/{id}: only sent fields change, null clears description/dueDate/categoryId, `updatedAt` always refreshed, `409 Complete all subtasks first` when moving to DONE with open subtasks; verify with tests for the partial-update, validation-order and DONE-rule scenarios

## 5. Subtasks (developer)

- [x] 5.1 Implement `src/services/subtasks.js` + `src/routes/subtasks.js` for POST, PATCH and DELETE, returning the whole todo (201/200) or 204, updating the parent `updatedAt`, with `404 Todo not found` / `404 Subtask not found` (including a subtask of another todo) and `409 Todo is already done` for new or reopened subtasks on a DONE todo; verify with tests for every scenario in `specs/todo-subtasks/spec.md`

## 6. Persistence and docs (developer)

- [x] 6.1 Write `projects/todo-api/README.md` with requirements (Node 22.13+), the one-line install-and-start command `npm install && npm start` (port 8080, `PORT`/`DB_PATH` overrides), the test command `npm test`, and the endpoint list; verify the documented commands run as written from a clean checkout

## 7. Acceptance tests (tester)

- [x] 7.1 AC1 - Every category, todo and subtask endpoint returns the documented status code and body shape (201/200/204, `{"data": ...}`, `{"data": ..., "total": n}`, todos in creation order, DELETE todo removes its subtasks)
- [x] 7.2 AC2 - A todo created with only a title gets description null, status TODO, priority MEDIUM, dueDate null, categoryId null, subtasks [] and app-set id/createdAt/updatedAt; a new subtask has done false
- [x] 7.3 AC3 - PATCH /todos/{id} and PATCH subtask change only the fields sent, null clears description/dueDate/categoryId, and updatedAt moves forward while createdAt stays
- [x] 7.4 AC4 - DONE is refused with 409 "Complete all subtasks first" while a subtask is open; a DONE todo refuses a new or reopened subtask with 409 "Todo is already done"; a category used by a todo is refused with 409 "Category is in use"
- [x] 7.5 AC5 - Every listed error returns its exact status code and message in `{"error": ""}` format, including "Invalid request body" for malformed JSON, and the validation order in the specs
- [x] 7.6 AC6 - Data written to a temp-file database is still returned, with the same ids and values, after closing and reopening the app on the same file
- [x] 7.7 AC7 - From a fresh clone, `npm install && npm start` serves the API on port 8080 and `npm test` runs the suite, and both commands appear in the README
- [x] 7.8 AC8 - `npm test` passes with tests named after AC1 to AC5, no skipped or `.only` tests, and exit code 0
