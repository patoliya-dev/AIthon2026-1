# Test report - KAN-8

Result: PASS
Command: cd projects/todo-api && npm test
Totals: 356 passed, 0 failed, 0 skipped

| Criterion | Tests | Result | Evidence |
|---|---|---|---|
| AC1 - GET /categories/{id} returns 200 and the category with the same fields as POST /categories | tests/kan-8.test.js › AC1 - ... (5 tests) | PASS | Exact body `{"id":"1","name":"Work"}`, key order `['id','name']` equal to POST response, trimmed name `"  Home  "` -> `"Home"`, correct row among several, list endpoint unchanged. Manual: `GET /categories/1` -> 200 `{"id":"1","name":"Work"}` |
| AC2 - An id that matches no category returns 404 with the exact message "Category not found" | tests/kan-8.test.js › AC2 - ... (11 tests) | PASS | 999 on empty and non-empty DB, exact string, invalid ids `abc`, `0`, `01`, `-1`, `1.5`, `1e3`, `%20`, very large id. Manual: `/categories/999` and `/categories/abc` -> 404 `{"error":"Category not found"}` |
| AC3 - A deleted category returns 404 "Category not found" | tests/kan-8.test.js › AC3 - ... (2 tests) | PASS | DELETE 204 then GET 404; other categories still readable. Manual: DELETE -> 204, then GET -> 404 `{"error":"Category not found"}` |
| AC4 - Automated tests cover AC1 to AC3, and all existing tests pass | Full suite: 10 files, 356 tests (18 in kan-8.test.js) | PASS | `npm test` exits 0, 0 failed, 0 skipped, no `.only`/`.skip` in tests/ |

Manual check: started the app with `PORT=18088 DB_PATH=<temp file> npm start`, ran the curl sequence POST 201 -> GET 200 -> GET 999 404 -> GET abc 404 -> DELETE 204 -> GET 404, then stopped the server by PID.

## Failures
None

## Existing tests changed
None
