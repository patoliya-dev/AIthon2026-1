# Test report - KAN-9

Result: PASS
Command: cd projects/todo-api && npm test
Totals: 365 passed, 0 failed, 0 skipped (10 test files; 27 new KAN-9 tests, 338 earlier tests)

| Criterion | Tests | Result | Evidence |
|---|---|---|---|
| AC1 - `GET /todos/overdue` returns todos due before today's UTC date that are not DONE | tests/kan-9.test.js › AC1 - GET /todos/overdue returns todos due before today (UTC) that are not DONE (8 tests) | PASS | Covers TODO + IN_PROGRESS, today/tomorrow/next year excluded, UTC day start (00:00:00Z) and end (23:59:59Z), "today" re-evaluated per request, real clock run, dueDate moved into the past via PATCH. Manual: A (2026-12-20) and D (2025-06-30) returned. "Today" (2026-12-26) and E (2026-12-31) were excluded |
| AC2 - todos without a due date are excluded | tests/kan-9.test.js › AC2 - todos without a due date are excluded (3 tests) | PASS | Never set, created with `null`, cleared with PATCH `null`. Manual: B (no date) excluded; D dropped after PATCH `dueDate: null` |
| AC3 - DONE todos are excluded | tests/kan-9.test.js › AC3 - completed (DONE) todos are excluded (3 tests) | PASS | DONE with past date excluded; dropped after PATCH to DONE; returns when reopened. Manual: C (DONE, 2026-12-01) excluded; A dropped after PATCH status DONE |
| AC4 - creation order and correct total | tests/kan-9.test.js › AC4 - overdue todos are returned in creation order with the correct total (4 tests) | PASS | The spec's A..E mix gives `["A","D"]`, total 2. Order follows creation, not dueDate. Order holds after a delete. Empty result is exactly `{"data":[],"total":0}`. Manual: same A..E mix gave ids 1, 4 and `"total":2` |
| AC5 - existing response and error conventions | tests/kan-9.test.js › AC5 - the endpoint follows existing response and error conventions (7 tests) | PASS | Field order `id..updatedAt` with subtasks, byte-identical to `GET /todos/{id}` and to the `GET /todos` item. Not treated as an id. `GET /todos/999` and `/todos/overdues` give 404 `{"error":"Todo not found"}`. Query params ignored. PATCH/DELETE `/todos/overdue` give 404 Todo not found. 500 `{"error":"Internal server error"}` on DB failure. Manual: overdue item for id 1 equal to `GET /todos/1`; `/todos/999` gave 404 `{"error":"Todo not found"}`; `?status=DONE&limit=0` ignored |
| AC6 - automated tests and existing functionality unaffected | full `npm test` run + tests/kan-9.test.js › AC6 - existing functionality is not affected (2 tests) | PASS | All 338 earlier tests pass. `git status` shows no changes to existing test files, only the new `tests/kan-9.test.js`. Manual: `GET /todos` listed all 6 todos in creation order, total 6 |

Manual check: started the app with the documented `npm start` on port 8080 (DB_PATH set to a temp file so `data/todo.db` was not touched), ran the curl calls above on 2026-12-26 UTC, then stopped the server by PID and confirmed port 8080 was free afterwards.

## Failures
None

## Existing tests changed
None
