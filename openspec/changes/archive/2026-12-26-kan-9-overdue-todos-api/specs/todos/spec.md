## ADDED Requirements

### Requirement: List overdue todos
`GET /todos/overdue` SHALL respond 200 with `{"data": [...], "total": n}`, where `data` holds, in full todo shape, every todo whose `dueDate` is earlier than the current UTC date and whose `status` is not `DONE`. Todos without a `dueDate`, DONE todos and todos due today or later SHALL be excluded. `data` SHALL be in creation order and `total` SHALL equal the number of todos in `data`. (AC1, AC2, AC3, AC4, AC5)

#### Scenario: Past-due open todos are returned
- **GIVEN** today's UTC date is `2026-12-26`
- **AND** todos `"Late TODO"` (status `TODO`, dueDate `2026-12-25`) and `"Late in progress"` (status `IN_PROGRESS`, dueDate `2026-01-01`) exist
- **WHEN** a client sends `GET /todos/overdue`
- **THEN** the response is 200, `data` holds exactly those two todos and `total` is `2`

#### Scenario: Todos without a due date are excluded
- **GIVEN** a todo with status `TODO` and dueDate `null`
- **WHEN** a client sends `GET /todos/overdue`
- **THEN** the response is 200 with body `{"data": [], "total": 0}`

#### Scenario: DONE todos are excluded
- **GIVEN** today's UTC date is `2026-12-26`
- **AND** a todo with status `DONE` and dueDate `2026-12-01`
- **WHEN** a client sends `GET /todos/overdue`
- **THEN** the response is 200 and that todo is not in `data`

#### Scenario: Todos due today or later are excluded
- **GIVEN** today's UTC date is `2026-12-26`
- **AND** a todo with status `TODO` and dueDate `2026-12-26` and another with dueDate `2026-12-27`
- **WHEN** a client sends `GET /todos/overdue`
- **THEN** the response is 200 with body `{"data": [], "total": 0}`

#### Scenario: Creation order and total among mixed todos
- **GIVEN** today's UTC date is `2026-12-26`
- **AND** todos are created in this order: `"A"` (TODO, dueDate `2026-12-20`), `"B"` (TODO, no dueDate), `"C"` (DONE, dueDate `2026-12-01`), `"D"` (IN_PROGRESS, dueDate `2025-06-30`), `"E"` (TODO, dueDate `2026-12-31`)
- **WHEN** a client sends `GET /todos/overdue`
- **THEN** the response is 200, `data[0].title` is `"A"`, `data[1].title` is `"D"` and `total` is `2`

#### Scenario: Overdue todos use the full todo shape
- **GIVEN** an overdue todo with one subtask
- **WHEN** a client sends `GET /todos/overdue`
- **THEN** each item in `data` has the fields `id, title, description, status, priority, dueDate, categoryId, subtasks, createdAt, updatedAt` in that order, equal to what `GET /todos/{id}` returns for that todo, including its subtask

#### Scenario: Overdue status follows the current state
- **GIVEN** an overdue todo with status `TODO`
- **WHEN** a client sets it to `DONE` with `PATCH /todos/{id}` and then sends `GET /todos/overdue`
- **THEN** the response is 200 and that todo is no longer in `data`

#### Scenario: The overdue route is not treated as a todo id
- **WHEN** a client sends `GET /todos/overdue` with no todos stored
- **THEN** the response is 200 with body `{"data": [], "total": 0}`, not 404 `{"error": "Todo not found"}`
- **AND** `GET /todos/999` for a missing todo still returns 404 with body `{"error": "Todo not found"}`

#### Scenario: Query parameters are ignored
- **GIVEN** today's UTC date is `2026-12-26` and one overdue todo exists
- **WHEN** a client sends `GET /todos/overdue?status=DONE&limit=0`
- **THEN** the response is 200, `data` holds that overdue todo and `total` is `1`

### Requirement: Overdue endpoint leaves existing behaviour unchanged
Adding `GET /todos/overdue` SHALL NOT change the behaviour of any existing endpoint. The overdue endpoint SHALL be covered by automated tests, and the full test suite, including every earlier test, SHALL pass unchanged. (AC6)

#### Scenario: Existing suite and new tests pass
- **WHEN** `npm test` is run in `projects/todo-api/`
- **THEN** it exits 0 with the new KAN-9 tests and all earlier tests passing, none skipped and none modified

#### Scenario: Listing all todos is unaffected
- **GIVEN** one overdue todo and one todo without a dueDate
- **WHEN** a client sends `GET /todos`
- **THEN** the response is 200, `data` holds both todos in creation order and `total` is `2`
