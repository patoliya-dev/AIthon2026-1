# Proposal

## Why

KAN-9 - Title: Add Todo Priority Update and Overdue Todos APIs (description retitled "Add Todo Overdue Todos API").

Users can list all todos but cannot see which ones are late. They need a single call that returns the todos whose due dates have passed and that are not yet DONE, so they can track pending work.

## What Changes

- New endpoint `GET /todos/overdue` in `projects/todo-api/`. It responds 200 with `{"data": [...], "total": n}`, the same list shape as `GET /todos`.
- A todo is overdue when its `dueDate` is earlier than today's UTC date and its `status` is not `DONE`. Todos without a `dueDate` and DONE todos are never returned.
- Results are in creation order and `total` equals the number of todos returned.
- `GET /todos/overdue` is matched before `GET /todos/{id}`, so it no longer falls through to `404 Todo not found`. All other existing endpoints behave exactly as before.
- README endpoint table gains the new route.

## Acceptance criteria

The ticket has no separate acceptance-criteria field. These criteria are taken from the description, sentence by sentence:

- **AC1** - `GET /todos/overdue` returns todos whose `dueDate` is earlier than today's UTC date and whose status is not DONE.
- **AC2** - Todos without a due date are excluded.
- **AC3** - Completed (DONE) todos are excluded.
- **AC4** - Todos are returned in creation order with the correct `total`.
- **AC5** - The endpoint follows the existing response and error conventions (list shape `{"data": [...], "total": n}`, full todo shape, `{"error": "<message>"}` errors).
- **AC6** - Automated tests cover the endpoint and existing functionality is not affected (the existing test suite still passes).

## Capabilities

### New Capabilities
- None.

### Modified Capabilities
- `todos`: adds the requirement "List overdue todos" (new endpoint on the existing todos resource). No existing requirement text changes.

## Impact

- `projects/todo-api/src/routes/todos.js`: new `GET /overdue` route registered before `GET /:id`.
- `projects/todo-api/src/services/todos.js`: new query for overdue todos.
- `projects/todo-api/README.md`: one new row in the endpoint table.
- New test file `projects/todo-api/tests/kan-9.test.js`.
- No new dependencies, no schema change. Existing tests are not expected to change.

## Assumptions

Minor points the ticket leaves open, decided by the existing specs, coding standards or common convention:

- "Today" is the server's current date in UTC (`YYYY-MM-DD`), evaluated on every request. A todo due exactly today is **not** overdue ("earlier than today").
- "Status is not DONE" means `TODO` and `IN_PROGRESS` todos are both included.
- Each todo in `data` uses the full todo shape, including `subtasks`, identical to `GET /todos`.
- When no todo is overdue the response is 200 `{"data": [], "total": 0}`, not an error.
- Query parameters on `GET /todos/overdue` are ignored (no filtering, paging or sorting options), in line with "unknown request fields are ignored".
- The endpoint has no request-specific errors. Unknown routes and unexpected failures keep the existing `404 {"error": "Not found"}` and `500 {"error": "Internal server error"}` behaviour.
- The ticket's summary still mentions a priority-update API, but the description (rewritten 2026-12-26) covers only the overdue API. Priority changes stay as they are today through `PATCH /todos/{id}`; no new priority endpoint is built.

## Out of scope

The ticket has no "Out of scope" section. Not built in this change:

- A dedicated priority-update API (removed from the ticket description).
- Any change to existing endpoints, validation or business rules.
