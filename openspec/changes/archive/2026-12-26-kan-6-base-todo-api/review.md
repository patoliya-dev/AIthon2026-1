# Review - KAN-6

Verdict: APPROVED

This is the re-review after fix round 1. The work is still untracked, so `git diff ketan...HEAD` is empty. I reviewed every untracked file under `projects/todo-api/` (src, all 9 test files, README, package.json, .gitignore) against `ticket.md`, `proposal.md`, `design.md`, `tasks.md`, `specs/**` and `test-report.md`.

These behaviours were accepted by the engineer and are not flagged: a non-string `description` is validated after `categoryId`; bodies over 100kb return 413 `{"error":"Invalid request body"}`; non-positive-integer path ids return the resource's 404.

## Round 1 findings, re-checked

| # | Was | Status | Evidence |
|---|---|---|---|
| 1 | blocking: client errors returned 500 | FIXED | `errorHandler` (`src/errors.js:33-56`) now sends non-HttpError errors with a 4xx `status`/`statusCode` to a client response. A `URIError` gets 404 `Not found`; anything else gets 400 `Invalid request body`. Neither is logged. Real 500s are still logged. I reproduced the three requests myself: `charset=latin1` gives 400 `{"error":"Invalid request body"}`, `Content-Encoding: bogus` gives 400 `{"error":"Invalid request body"}`, and `GET /todos/%E0%A4%A` gives 404 `{"error":"Not found"}`. Tests in `tests/app.test.js:46-81` cover all three and assert `console.error` is not called. They also pin the accepted 413. |
| 2 | minor: title validated twice on create | FIXED | `parseCreate` (`src/routes/todos.js:68-71`) passes `{ ...body, title: body.title }` to `parseFields`. Title is therefore always checked, checked once, and checked first. Missing title still returns `Title is required`, which the tests confirm. |
| 3 | minor: UPDATE SQL built with a template literal | FIXED | A comment now says the column names come from the fixed `COLUMNS` map, and the keys are filtered with `Object.hasOwn(COLUMNS, field)` (`src/services/todos.js:94-97`). All values use `?`. |
| 4 | minor: persistence test could pass on empty data | FIXED | `tests/persistence.test.js:21-24` asserts the written category, todo and subtask before closing. |
| 5 | minor: AC-named tests and test-report.md missing | FIXED | `tests/kan-6.test.js` (198 tests) and `test-report.md` now exist. There are describe blocks `AC1 - ...` to `AC8 - ...`, and AC6 and AC7 include manual checks. |

## Spec match

### todo-api-service
- Error format: OK. All 15 ticket strings match verbatim in one `messages` object, and both `errors.test.js` and the AC5 test pin them. Unknown routes return 404 `Not found`. Unexpected errors return 500 `Internal server error` with no stack trace. Client errors no longer get 500.
- Invalid request body: OK. Malformed JSON, non-object JSON, and malformed JSON on every body endpoint all return the error, and a missing body is treated as `{}`.
- Ids: OK. Ids are strings, are never reused, and a non-matching path id returns the resource's 404.
- Data survives restarts: OK. Storage is a SQLite file, covered by the AC6 test and the manual restart check in the report.
- Install, start and test: OK. `npm start` answered on 8080 in round 1 and in the tester's fresh-copy check. `npm test` passes 338/338 with exit 0. Both commands are in the README.

### categories, todos, todo-subtasks
- Every requirement and scenario is still implemented as listed in round 1. The fix round changed only `errors.js`, `parseCreate`, the `updateTodo` column filter, and tests. I re-read all three and found no regressions.
- No scope creep. Developer tasks 1.1-6.1 are done. Tester tasks 7.x are still `[ ]` in tasks.md, but `test-report.md` shows each one done. The orchestrator can tick them.

## Tests

- `tests/kan-6.test.js` has one describe block per criterion (AC1-AC8), named `AC<n> - <criterion text>`. Each case asserts exact status codes, exact `messages.*` strings with the full `{"error": ...}` body and a JSON content type, full response shapes and key order, before/after state for every 409, and the validation order. The AC3 timestamp checks use fake timers, and AC6 also checks that the business rules and id sequence still hold after reopening.
- No `.only`, `.skip`, `.todo`, `xit` or `xdescribe` anywhere in `tests/`. The only match is the banned-word list inside the AC8 self-check.
- No tests were weakened. All tests are new in this change (no MODIFIED requirements), and the fix round only added tests and assertions.

## Findings

| # | Severity | File:line | Finding | Fix |
|---|---|---|---|---|
| 1 | minor | projects/todo-api/tests/app.test.js:48-53, 58-63, 68-73 (and 37-41) | `console.error` spies and overrides are restored only after the assertions. If an assertion fails, the mock leaks into later tests in the same file. Passing runs are not affected. | Restore in `afterEach(() => vi.restoreAllMocks())` instead of inline. |
| 2 | minor | openspec/changes/kan-6-base-todo-api/tasks.md:33-40 | Tester tasks 7.1-7.8 are still `[ ]` although `test-report.md` shows them passed. | Tick them before archiving. |

There are no blocking findings.

## Checks run

- `git status --porcelain`: only `openspec/changes/kan-6-base-todo-api/` and `projects/` are untracked. `git diff ketan...HEAD` and `git diff` are both empty.
- `npm test`: 9 files, 338 tests passed, exit 0.
- `grep -rnE '\.(only|skip|todo)\(|\bxit\(|\bxdescribe\(' tests`: no hits apart from the AC8 banned-word list.
- Supertest probe script: charset latin1 gave 400, bogus Content-Encoding gave 400, a malformed path encoding gave 404 `Not found`, a 200kb body gave 413 (accepted), `text/plain` gave 400 `Title is required`, a huge categoryId gave 400, a huge path id gave 404, unknown method/route gave 404 `Not found`, and `__proto__` in the body was ignored.
- `grep -rnE '(prepare|exec)\(\s*\`' projects/ --include=*.js | grep -v node_modules`: 2 hits. `todos.js:68` has no interpolation. `todos.js:96` interpolates only column names from the `COLUMNS` whitelist, with values bound. Both are safe.
- Secrets grep (`token|secret|password|api[_-]?key`) over the untracked files: the only hit is this review file, where the command itself is quoted. No secrets.
- `npm audit --omit=dev --audit-level=high`: found 0 vulnerabilities.
- `grep -rn "console\." src`: only the error middleware (`errors.js:55`) and `server.js:14`, both allowed.
- Environment note, not about the code: `test-report.md` says a stray `node src/server.js` process from an earlier agent is listening on port 8091, and its deleted DB file makes writes return 500. The engineer should stop it. No `data/` folder exists in `projects/todo-api/` now.
