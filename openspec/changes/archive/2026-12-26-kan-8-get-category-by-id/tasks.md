# Tasks

## 1. Get category endpoint (developer)

- [x] 1.1 Add `getCategory(db, id)` to `projects/todo-api/src/services/categories.js` that selects one category with a prepared statement, throws `HttpError(404, messages.categoryNotFound)` when missing, and returns `toCategoryJson(row)`; verify `GET /categories/1` returns the created category in a quick test run
- [x] 1.2 Add `GET /:id` to `projects/todo-api/src/routes/categories.js` that returns 404 `messages.categoryNotFound` for an id failing `isValidId`, otherwise responds 200 with `getCategory(db, id)`; verify `GET /categories/abc` and `GET /categories/999` return 404 `{"error": "Category not found"}` and `GET /categories` still lists all categories
- [x] 1.3 Add `GET /categories/{id}` to the endpoint list in `projects/todo-api/README.md`; verify the README lists it next to the other category endpoints

## 2. Acceptance tests (tester)

- [x] 2.1 AC1 - `GET /categories/{id}` for a created category returns 200 with exactly `{"id": "1", "name": "Work"}`, the same fields and order as the `POST /categories` response, including the trimmed stored name
- [x] 2.2 AC2 - `GET /categories/999` (no such category) and `GET /categories/abc` return 404 with body `{"error": "Category not found"}`, the message imported from `messages`
- [x] 2.3 AC3 - After `DELETE /categories/1` returns 204, `GET /categories/1` returns 404 with body `{"error": "Category not found"}`
- [x] 2.4 AC4 - `tests/kan-8.test.js` has tests named after AC1 to AC3, and `npm test` in `projects/todo-api` exits 0 with every existing test passing and no skipped or `.only` tests
