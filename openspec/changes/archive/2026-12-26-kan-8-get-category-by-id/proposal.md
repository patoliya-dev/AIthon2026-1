# Proposal

## Why

KAN-8 - Get a single category by id. Categories can be created, listed and deleted, but there is no way to read one category, so a client must load the whole list to show one category's details.

Acceptance criteria:
- AC1 - `GET /categories/{id}` returns 200 and the category with the same fields as `POST /categories`.
- AC2 - An id that matches no category returns 404 with the exact message "Category not found".
- AC3 - A deleted category returns 404 "Category not found".
- AC4 - Automated tests cover AC1 to AC3, and all existing tests pass.

## What Changes

- Add the endpoint `GET /categories/{id}` that responds 200 with `{"id": "<string>", "name": "<name>"}`, the same shape and field order as `POST /categories`.
- An id that matches no category (never existed, deleted, or not a valid id) responds 404 `{"error": "Category not found"}`.
- No existing endpoint changes behaviour.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `categories`: adds the requirement "Get a category by id". Existing requirements are unchanged.

## Impact

- Code: `projects/todo-api/src/routes/categories.js` (new GET `/:id` route), `projects/todo-api/src/services/categories.js` (new lookup function reusing `toCategoryJson`).
- Tests: new `projects/todo-api/tests/kan-8.test.js`. No existing test changes.
- Docs: endpoint list in `projects/todo-api/README.md`.
- API: one new read-only endpoint. No breaking changes, no schema change, no new dependency.

## Assumptions

- A path id that is not a positive integer (for example `abc`, `0`, `01`) is treated as matching no category and returns 404 `{"error": "Category not found"}`, the same as `DELETE /categories/{id}` already does.
- The returned `name` is the stored (trimmed) name, exactly as `POST /categories` and `GET /categories` return it.
- The response body is the bare category object, not wrapped in `{"data": ...}`, as the ticket's example shows.

## Out of scope

Updating or renaming categories, and listing a category's todos.
