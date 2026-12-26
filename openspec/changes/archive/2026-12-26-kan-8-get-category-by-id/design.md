# Design

## Context

`projects/todo-api` already has a categories router (POST, GET list, DELETE `/:id`) and service with `toCategoryJson(row)`, `categoryExists(db, id)` and the `isValidId` path check. `messages.categoryNotFound` ("Category not found") already exists in `src/errors.js`. See proposal.md for motivation.

## Goals / Non-Goals

**Goals:**
- Add `GET /categories/:id` following the existing route -> service -> serializer pattern from the coding-standards skill.

**Non-Goals:**
- No change to the database schema, the other category endpoints, or the error middleware.

## Decisions

- **Service function `getCategory(db, id)`** in `src/services/categories.js`: one prepared statement `SELECT id, name FROM categories WHERE id = ?`; throws `HttpError(404, messages.categoryNotFound)` when no row; returns `toCategoryJson(row)`. Reusing `toCategoryJson` guarantees the same fields and order as `POST /categories` (AC1). Alternative: filtering `listCategories` in the route - rejected, loads every row and puts logic in the route.
- **Route `router.get('/:id', ...)`** in `src/routes/categories.js`: if `!isValidId(req.params.id)` throw 404 `messages.categoryNotFound` (same as DELETE), otherwise `res.json(getCategory(db, req.params.id))` with the default 200. Registering `/:id` does not clash with `GET /` (the list).
- **Messages:** import `messages.categoryNotFound`; no new message strings.
- **Tests:** new file `tests/kan-8.test.js` using `makeApp()` from `tests/helpers.js`, with `describe` blocks named `AC1 - ...`, `AC2 - ...`, `AC3 - ...`, asserting exact status, full body (`toEqual` plus key order), and messages imported from `src/errors.js`.

No deviation from the coding standards.

## Affected existing tests

None should change. `tests/categories.test.js` and `tests/kan-6.test.js` cover POST, GET list and DELETE, whose behaviour is unchanged. No existing test asserts that `GET /categories/{id}` returns 404 "Not found", so adding the route breaks nothing. The whole suite must stay green (AC4).

## Risks / Trade-offs

- [A route ordering mistake could shadow `GET /categories`] -> `/:id` needs a path segment, so it cannot match `/`; the existing list tests confirm it.
