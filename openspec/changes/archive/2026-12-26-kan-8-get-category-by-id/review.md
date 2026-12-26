# Review - KAN-8

Verdict: APPROVED

## Spec match

Requirement "Get a category by id" (ADDED, categories):

- Scenario "Existing category returned" (AC1): OK. `getCategory` returns `toCategoryJson(row)`, the same serializer that `POST /categories` uses. Tested in `tests/kan-8.test.js:28-46`, which checks the exact body, key order `['id','name']` and that `id` is a string.
- Scenario "Trimmed name returned as stored" (AC1): OK. Tested at `tests/kan-8.test.js:48-54` with `"  Home  "` -> `"Home"`.
- Scenario "Unknown category" (AC2): OK. Tested at `tests/kan-8.test.js:75-87` on an empty DB and on a DB with rows. Both the `messages` import and the literal "Category not found" are asserted.
- Scenario "Deleted category" (AC3): OK. Tested at `tests/kan-8.test.js:103-122`: DELETE returns 204, then GET returns 404, and the other categories can still be read.
- Scenario "Id that is not a valid id": OK. The route rejects the id with `isValidId` before the service runs, the same way DELETE does. Tested with `abc`, `0`, `01`, `-1`, `1.5`, `1e3`, `%20` and a very large id.
- AC4: OK. The `describe` blocks are named AC1, AC2 and AC3. The full suite passes: 10 files, 356 tests, none skipped, no `.only`.
- `GET /categories` (the list) is not affected: OK. Tested at `tests/kan-8.test.js:65-71`.
- Error message: only `messages.categoryNotFound` is used. Its value is `'Category not found'` (`src/errors.js:12`), which matches the ticket character for character. No new message strings.
- Response shape: a bare `{"id","name"}` object with status 200, as the ticket example shows.
- Tasks: 1.1 to 1.3 (developer) and 2.1 to 2.4 (tester) are all marked `[x]` and are all done.
- Scope creep: none. There is no update or rename endpoint and no listing of a category's todos. The README gained one row for the new endpoint.
- Existing tests: none changed (`git diff --stat -- projects/todo-api/tests` is empty, and the only new file is `kan-8.test.js`).

## Findings
| # | Severity | File:line | Finding | Fix |
|---|---|---|---|---|
| - | - | - | No findings. | - |

## Checks run
- `git diff chore/build-ticket-jira-status...HEAD`: empty, because HEAD equals the base and all the work is uncommitted.
- `git status --porcelain` / `git diff`: 3 files modified (README.md, routes/categories.js, services/categories.js) and 2 untracked (the change folder and `tests/kan-8.test.js`). The code follows route -> service -> serializer, has a thin route, uses a prepared statement with `?`, and contains no dead code, debug logging or commented-out code.
- The error path throws `HttpError` synchronously in an Express 5 handler, so the error middleware handles it. Nothing can produce an unhandled rejection.
- `grep -rnE '(prepare|exec)\(\s*\`' projects/`: 2 hits, both in `src/services/todos.js` (lines 68 and 96) and both older than this change. Line 68 interpolates nothing. Line 96 interpolates only column names from the fixed COLUMNS map, and values are bound. Safe.
- Secret / debug grep (`token|secret|password|api[_-]?key|console.log|.only|.skip`) over the working diff and the new test file: no hits.
- `npm test` in projects/todo-api: 10 files, 356 tests passed, 0 skipped.
- `npx vitest run tests/kan-8.test.js`: 18 passed.
- `npm audit --omit=dev --audit-level=high`: found 0 vulnerabilities.
- test-report.md: PASS, and it matches the numbers above.
