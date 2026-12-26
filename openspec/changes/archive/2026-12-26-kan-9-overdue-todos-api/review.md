# Review - KAN-9

Verdict: APPROVED

Scope: the developer diff (uncommitted working tree on `feature/KAN-9-overdue-todos-api`, base `ui-test`; `git diff ui-test...HEAD` is empty, so the review covers `git diff` only): `projects/todo-api/src/services/todos.js`, `src/routes/todos.js` and `README.md`. The tester was still writing `tests/kan-9.test.js` while this review ran, and the file did not exist yet. Tasks 2.1-2.6 are not reviewed here. See the last section.

## Spec match

Requirement "List overdue todos":
- Past-due open todos are returned (AC1): OK. SQL `due_date < ? AND status <> 'DONE'` includes TODO and IN_PROGRESS. A smoke run returned A (TODO, past) and D (IN_PROGRESS, past).
- Todos without a due date are excluded (AC2): OK. `due_date IS NOT NULL`. B (no dueDate) was excluded in the smoke run.
- DONE todos are excluded (AC3): OK. C (DONE, past) was excluded. The query reads current state, so a PATCH to DONE takes effect.
- Todos due today or later are excluded (AC1): OK. Strict `<` against `new Date().toISOString().slice(0, 10)` (UTC). E (due today) was excluded.
- Creation order and total (AC4): OK. `ORDER BY id`, `total: data.length`.
- Full todo shape (AC5): OK. It goes through the same `toTodoJson` via the new `withSubtasks` helper. Field order and the subtask were present in the smoke output.
- Route is not treated as an id (AC5): OK. `/overdue` is registered before `/:id`. An empty DB gives 200 `{"data":[],"total":0}`, and `GET /todos/999` still gives 404.
- Query parameters are ignored: OK. `?status=DONE&limit=0` returned the same 2 todos.

Requirement "Overdue endpoint leaves existing behaviour unchanged" (AC6):
- `listTodos` was refactored onto `withSubtasks` with the same query and output. The existing suite passes (9 files, 338 tests). No existing test files are modified (`git diff -- tests` is empty).
- New KAN-9 tests: pending from the tester (see below).

Scope creep: none. No priority-update endpoint, no new messages, no schema change, no new dependencies. The README gains only the one row it should.

Developer tasks 1.1-1.3 marked `[x]`: all done as described.

## Findings

| # | Severity | File:line | Finding | Fix |
|---|---|---|---|---|
| 1 | minor | projects/todo-api/src/services/todos.js:55-63 | `withSubtasks` loads every subtask in the DB even when `listOverdueTodos` returns only a few rows. This is correct, and it matches the design decision to reuse the helper. It only costs efficiency on large tables. | Optional: filter subtasks by the returned todo ids later if size grows. No action needed for this ticket. |

No blocking findings.

## Tests (pending, outside this diff)

`projects/todo-api/tests/kan-9.test.js` did not exist when this review ran. These items were not checked:
- every AC1-AC6 scenario has a test that would fail if the behaviour broke
- there are no `.skip` or `.only` tests
- the date is set deterministically (`vi.useFakeTimers({ toFake: ['Date'] })`)

The orchestrator should confirm all three through test-report.md before committing. If the tester changes any existing test file, that change needs a new review, because there is no MODIFIED requirement to justify it.

## Checks run

- `git status --porcelain` / `git diff`: 3 modified files plus the untracked change folder. `git diff ui-test...HEAD` is empty.
- `grep -rnE '(prepare|exec)\(\s*\`' projects/ --include=*.js`: 3 hits. The new overdue query (line 72) binds `todayUtc` with `?`, so nothing is interpolated. The INSERT and UPDATE hits are older code and outside this diff. The UPDATE interpolates column names only, and they come from the fixed `COLUMNS` map.
- `git diff | grep -niE "token|secret|password|api[_-]?key"`: no hits.
- `npm audit --omit=dev --audit-level=high`: found 0 vulnerabilities.
- `npm test`: 9 files, 338 tests passed. This does not include the KAN-9 tests yet.
- Smoke run with an in-memory DB and Supertest (temporary script, deleted afterwards): empty DB gives 200 `{"data":[],"total":0}`. A mixed set of todos gives A and D in order with total 2, including A's subtask. Query params are ignored, and `GET /todos/999` gives 404.
