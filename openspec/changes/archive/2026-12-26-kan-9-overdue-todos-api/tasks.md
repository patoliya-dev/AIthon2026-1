# Tasks

## 1. Overdue todos endpoint (developer)

- [x] 1.1 In `projects/todo-api/src/services/todos.js`, extract the subtask-grouping logic of `listTodos` into a helper and add `listOverdueTodos(db, todayUtc)` using a prepared statement (`due_date IS NOT NULL AND due_date < ? AND status <> 'DONE' ORDER BY id`); verify `listTodos` output is unchanged by running the existing `npm test`
- [x] 1.2 In `projects/todo-api/src/routes/todos.js`, register `GET /overdue` before `GET /:id`; it computes today's UTC date (`YYYY-MM-DD`) and responds 200 `{ data, total: data.length }`; verify with `curl localhost:8080/todos/overdue` returning `{"data":[],"total":0}` on an empty DB
- [x] 1.3 Add `GET /todos/overdue` to the endpoint table in `projects/todo-api/README.md` (200 and `{"data": [...], "total": n}`, todos due before today (UTC) that are not DONE, in creation order); verify the row is present

## 2. Acceptance tests (tester)

All in `projects/todo-api/tests/kan-9.test.js`, with "today" fixed to `2026-12-26` (UTC) as described in design.md.

- [x] 2.1 AC1 - `GET /todos/overdue` returns 200 with TODO and IN_PROGRESS todos whose dueDate is before today's UTC date, and excludes todos due today or later
- [x] 2.2 AC2 - todos with no dueDate (never set, or cleared with `null`) are not returned
- [x] 2.3 AC3 - DONE todos with a past dueDate are not returned, including a todo that becomes DONE via `PATCH`
- [x] 2.4 AC4 - with a mix of todos, `data` is in creation order and `total` equals the number of overdue todos; empty result is `{"data": [], "total": 0}`
- [x] 2.5 AC5 - each item has the full todo shape in field order (including subtasks) equal to `GET /todos/{id}`; the route is not treated as an id (no `404 {"error": "Todo not found"}`), `GET /todos/999` still returns 404 `{"error": "Todo not found"}`, and query parameters are ignored
- [x] 2.6 AC6 - `npm test` exits 0 with all earlier tests unchanged and passing, and `GET /todos` still lists every todo with the correct `total`
