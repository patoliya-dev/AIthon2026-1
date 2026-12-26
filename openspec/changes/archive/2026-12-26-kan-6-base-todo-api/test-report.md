# Test report - KAN-6

Result: PASS
Command: cd projects/todo-api && npm test
Totals: 338 passed, 0 failed, 0 skipped

(Re-run after fix round 1. 9 test files: 140 developer tests + 198 acceptance tests in `tests/kan-6.test.js`. Exit code 0. No `.skip`/`.only`/`.todo` in `tests/`.)

| Criterion | Tests | Result | Evidence |
|---|---|---|---|
| AC1 - All category, todo and subtask endpoints work as described | tests/kan-6.test.js › AC1 - All category, todo and subtask endpoints work as described (26 tests) | PASS | Every endpoint returns 201/200/204, `{"data": [...]}` and `{"data": [...], "total": n}` as specified. Todos come back in creation order with the ticket key order. DELETE todo removes its subtasks (checked in storage). Ids are strings and are not reused. |
| AC2 - Default values are set when fields are not sent | tests/kan-6.test.js › AC2 - Default values are set when fields are not sent (5 tests) | PASS | A title-only todo gets description/dueDate/categoryId null, TODO, MEDIUM, subtasks []. A new subtask gets done false even when `done: true` is sent. |
| AC3 - PATCH changes only the fields sent and updates updatedAt | tests/kan-6.test.js › AC3 - PATCH changes only the fields sent and updates updatedAt (11 tests) | PASS | Each field patched alone leaves the others unchanged. null clears description/dueDate/categoryId. Read-only and unknown fields are ignored. With a mocked clock, updatedAt moves forward and createdAt stays, including for subtask POST, PATCH and DELETE. |
| AC4 - All three business rules are enforced | tests/kan-6.test.js › AC4 - All three business rules are enforced (14 tests) | PASS | 409 Complete all subtasks first (todo unchanged, other fields in the request not applied). 409 Todo is already done for a new or reopened subtask (rename and delete still allowed, allowed again after leaving DONE). 409 Category is in use (category set on create, by PATCH, or on a DONE todo). |
| AC5 - Every error returns the listed status code and exact message | tests/kan-6.test.js › AC5 - Every error returns the listed status code and exact message (130 tests) | PASS | All 15 ticket messages, with their status codes, in `{"error": ...}` form. Boundaries covered: 100 vs 101 chars, blank, null, wrong types, impossible dates, leap day, unknown/non-numeric ids, malformed and non-object JSON on every body endpoint. Validation order checked for todos and subtasks. Live probes on the changed error handler: malformed JSON gave 400 Invalid request body, an undecodable path `/todos/%E0%A4%A` gave 404 Not found, an unsupported charset or Content-Encoding gave 400 Invalid request body, an unknown route gave 404 Not found. Nothing was logged to the server output. |
| AC6 - Data is still there after the app restarts | tests/kan-6.test.js › AC6 (1 test, temp-file DB close/reopen) + persistence.test.js + manual restart check | PASS | Manual: `PORT=8093 DB_PATH=<tmp>/todo.db npm start`, created a category, a todo with that category and a subtask (marked done) via curl, stopped the node process by PID (SIGTERM), started again on the same file. `GET /categories` and `GET /todos` were byte-identical (same ids, values, timestamps). After the restart `DELETE /categories/1` still returned 409 Category is in use, and a new todo got id "2". |
| AC7 - One command installs and starts on 8080, one command runs tests, both in README | tests/kan-6.test.js › AC7 (5 tests: README commands, port 8080, scripts, data/ ignored) + manual fresh-clone check | PASS | Copied the app without node_modules/data to a temp folder. `npm install && npm start` installed 122 packages and logged "todo-api listening on port 8080". `GET /todos` returned 200 `{"data":[],"total":0}`. The README example POST returned 201 with the ticket shape. Malformed JSON returned 400. Server stopped by PID. `npm test` in that copy: 338 passed, exit 0. |
| AC8 - Automated tests cover AC1 to AC5 and all pass | tests/kan-6.test.js › AC8 (6 tests) + full `npm test` run | PASS | describe blocks AC1 to AC5 exist. No skipped or focused tests anywhere in tests/. Full suite: 338 passed, 0 failed, 0 skipped, exit 0. |

## Failures

None.

Engineer-accepted behaviours (not counted as defects): non-string description is validated after categoryId; bodies over 100kb return 413 `{"error":"Invalid request body"}`; non-positive-integer path ids return the resource's 404 (asserted for `/todos/abc`, `/todos/1/subtasks/abc`, `/categories/abc`).

The stray server from an earlier agent (pid 65992, port 8091) noted in the first run is no longer running. Every process started for these checks was stopped by PID. No app processes remain.

## Existing tests changed

None. (`tests/app.test.js` and `tests/persistence.test.js` were changed by the developer in fix round 1, not by the tester.)
