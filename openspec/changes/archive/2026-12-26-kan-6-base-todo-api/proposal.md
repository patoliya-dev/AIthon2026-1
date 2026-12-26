# Proposal

## Why

KAN-6 - Create the base Todo API with categories and subtasks.

The repo has no application code yet. Users need an HTTP API to manage todos with categories, priorities, due dates and subtasks so that they can organise their work. This change sets up the first app, `projects/todo-api/`, from scratch on the team stack.

## What Changes

- New Node.js app in `projects/todo-api/` (Express 5, built-in `node:sqlite`, Vitest + Supertest), started on port 8080 with one command and tested with one command, both documented in its README.
- Category endpoints: `POST /categories`, `GET /categories`, `DELETE /categories/{id}`.
- Todo endpoints: `POST /todos`, `GET /todos`, `GET /todos/{id}`, `PATCH /todos/{id}`, `DELETE /todos/{id}`.
- Subtask endpoints: `POST /todos/{id}/subtasks`, `PATCH /todos/{id}/subtasks/{subtaskId}`, `DELETE /todos/{id}/subtasks/{subtaskId}`.
- Validation with the exact error messages from the ticket, all in the format `{"error": "<message>"}`.
- Three business rules: no DONE with open subtasks, no new or reopened subtask on a DONE todo, no deleting a category in use.
- Data stored in a SQLite file so it survives restarts.

## Acceptance criteria

- **AC1** - All category, todo and subtask endpoints work as described.
- **AC2** - Default values are set when fields are not sent.
- **AC3** - PATCH changes only the fields sent and updates updatedAt.
- **AC4** - All three business rules are enforced.
- **AC5** - Every error returns the listed status code and exact message.
- **AC6** - Data is still there after the app restarts.
- **AC7** - From a fresh clone, one command installs and starts the app on port 8080 and one command runs the tests. Both are in the README.
- **AC8** - Automated tests cover AC1 to AC5 and all pass.

## Capabilities

### New Capabilities
- `categories`: create, list and delete categories, with case-insensitive unique names and protection of categories in use.
- `todos`: create, list, read, partially update and delete todos, including field validation, defaults and the DONE rule.
- `todo-subtasks`: add, update and delete subtasks inside a todo, including the DONE-todo rule.
- `todo-api-service`: cross-cutting API behaviour: error format, invalid request bodies, id format, persistence across restarts, and how the app is installed, started and tested.

### Modified Capabilities
- None. This is the first change; there are no existing specs.

## Impact

- New folder `projects/todo-api/` with `package.json`, `README.md`, `src/`, `tests/`; `data/` (SQLite file) is git-ignored.
- New dependencies: `express` (runtime), `vitest` and `supertest` (dev). No native modules.
- Requires Node.js 22.13 or later.
- No existing code or tests are affected.

## Assumptions

Minor points the ticket leaves open, decided by the coding standards or common HTTP convention:

- **Error precedence:** (1) invalid JSON / body not an object -> `400 Invalid request body`; (2) unknown path resource -> 404 (`Todo not found` before `Subtask not found`); (3) field validation in this order: title, status, priority, dueDate, categoryId (first failure wins); (4) business rules -> 409. So a request that breaks a rule and also has an invalid field gets the 400.
- A request with no body is treated as an empty object (so `POST /todos` without a body returns `400 Title is required`).
- Titles and category names are trimmed before validation and stored trimmed. Length is counted in characters (Unicode code points) after trimming. A title of exactly 100 characters is valid; 101 is not.
- A title or category name that is missing, `null`, not a string, or only spaces gets `Title is required` / `Category name is required`.
- `status` and `priority` are case-sensitive (`"done"` is invalid). `null` or a non-string value gets the matching "Invalid ..." message.
- `dueDate` must match `YYYY-MM-DD` and be a real calendar date (`2026-02-30` is invalid). Past dates are allowed. `null` or missing means no due date.
- `categoryId` may be sent as a number or a string (`1` or `"1"`). `null` or missing means no category. Any other value that does not match an existing category gets `400 Category does not exist`.
- `description` must be a string or `null`; any other JSON type gets `400 Invalid request body`. It is stored as sent (not trimmed).
- `id`, `subtasks`, `createdAt`, `updatedAt` and unknown fields in a todo body are ignored. Subtasks are managed only through the subtask endpoints.
- A todo may be created with `status: "DONE"` (it has no subtasks yet).
- Subtask `title` follows the same rules and messages as the todo title. New subtasks always start with `done: false`; a `done` value in the POST body is ignored. In PATCH, a non-boolean `done` gets `400 Invalid request body`.
- On a DONE todo: changing a subtask's title, setting `done: true`, and deleting a subtask are allowed. Only adding a subtask or setting a done subtask to `done: false` is rejected with `409 Todo is already done`.
- Every successful `PATCH /todos/{id}` sets `updatedAt` to the current time, even when the body changes nothing. Creating, updating or deleting a subtask also sets the parent todo's `updatedAt`. `createdAt` never changes.
- Ids are positive integers returned as strings (`"1"`), never reused after delete. Subtask ids are unique across the app. A path id that does not match a record (including non-numeric) gets the 404 for that resource.
- Category response shape is `{"id", "name"}`. `GET /categories` returns categories in creation order. Subtasks appear in the todo in creation order with fields `id`, `title`, `done`.
- Todo field order in every response follows the ticket example: `id, title, description, status, priority, dueDate, categoryId, subtasks, createdAt, updatedAt`.
- Unknown routes return `404 {"error": "Not found"}`; unexpected server errors return `500 {"error": "Internal server error"}`.

## Out of scope

UI, login, search, filters, pagination and deployment.
