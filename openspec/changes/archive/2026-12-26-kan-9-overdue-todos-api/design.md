# Design

## Context

`projects/todo-api/` already serves `GET /todos` (list in creation order, `{data, total}`) and `GET /todos/{id}`. Todos store `due_date` as `YYYY-MM-DD` text or `NULL` and `status` as `TODO | IN_PROGRESS | DONE`. `listTodos(db)` in `src/services/todos.js` builds the full todo shape (with subtasks) via `toTodoJson`. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- Add `GET /todos/overdue` with the same list shape and serializer as `GET /todos`.
- Keep the change inside the existing todos router and service, following the coding standards.

**Non-Goals:**
- No new priority endpoint, no paging/filter query parameters, no DB schema change or index.

## Decisions

1. **Route order.** Register `router.get('/overdue', ...)` before `router.get('/:id', ...)` in `src/routes/todos.js`. Express matches in registration order, so `overdue` never reaches `todoIdParam` (which would answer `404 Todo not found`). Alternative: special-case `overdue` inside the `/:id` handler; rejected as harder to read.

2. **"Today" is computed in the route, passed to the service.** The route computes `todayUtc = new Date().toISOString().slice(0, 10)` and calls `listOverdueTodos(db, todayUtc)`. The service stays free of clock access and is trivially testable. Alternative: inject a clock into `createApp`; rejected because nothing else needs it.

3. **Filtering in SQL.** `SELECT * FROM todos WHERE due_date IS NOT NULL AND due_date < ? AND status <> 'DONE' ORDER BY id` with `?` = `todayUtc`. Plain string comparison is correct because every stored `due_date` is a validated `YYYY-MM-DD` value. `ORDER BY id` gives creation order, same as `listTodos`.

4. **Reuse the serializer and subtask loading.** Factor the subtask-grouping part of `listTodos` into a small helper used by both `listTodos` and `listOverdueTodos`, so both return identical shapes via `toTodoJson`. `listTodos` output must not change.

5. **Response.** Route responds `res.json({ data, total: data.length })`, the same as `GET /todos`. No new error messages; nothing is added to `messages` in `errors.js`.

6. **Tests.** New file `tests/kan-9.test.js`, one `describe` per criterion (`AC1 - ...` .. `AC6 - ...`). To control "today" deterministically, tests use `vi.useFakeTimers({ toFake: ['Date'] })` with `vi.setSystemTime(new Date('2026-12-26T12:00:00Z'))` (only `Date` is faked, so Supertest's timers keep working), restored in `afterEach`. If that proves unreliable, compute yesterday/today/tomorrow from the real UTC date instead; the assertions do not change.

## Existing tests affected

None. `GET /todos`, `GET /todos/{id}` and all other behaviour stays the same. No existing scenario covers `GET /todos/overdue` returning 404, so no earlier test depends on the old fall-through behaviour. The full suite must still pass unchanged (AC6).

## Risks / Trade-offs

- [Server clock or timezone wrong] -> "today" uses UTC from `toISOString()`, independent of local timezone; clock correctness is an operations concern.
- [Request straddling UTC midnight] -> one request uses one computed date; acceptable.
- [Full table scan on `due_date`] -> fine for this app's size; add an index later if needed.
