# todos Specification

## Purpose

Lets users create, list, read, partially update and delete todos with a title, description, status, priority, due date, category and subtasks.

## Requirements

### Requirement: Todo response shape
Every endpoint that returns a todo SHALL return the fields `id, title, description, status, priority, dueDate, categoryId, subtasks, createdAt, updatedAt` in that order. `id` and `categoryId` are strings or `null`; `createdAt`/`updatedAt` are UTC `YYYY-MM-DDTHH:MM:SSZ`; `subtasks` is a list of `{id, title, done}`. (AC1)

#### Scenario: Shape matches the ticket example
- **WHEN** a client sends `POST /todos` with `{"title": "Prepare demo", "priority": "HIGH", "dueDate": "2026-12-31"}`
- **THEN** the response is 201 with body `{"id": "1", "title": "Prepare demo", "description": null, "status": "TODO", "priority": "HIGH", "dueDate": "2026-12-31", "categoryId": null, "subtasks": [], "createdAt": "<now>", "updatedAt": "<now>"}` with keys in that order
- **AND** `createdAt` equals `updatedAt` and matches `^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$`

### Requirement: Create a todo
`POST /todos` SHALL create a todo from the JSON body and respond 201 with the todo. `id`, `createdAt` and `updatedAt` are set by the app. Fields `id`, `subtasks`, `createdAt`, `updatedAt` and unknown fields in the body SHALL be ignored. (AC1)

#### Scenario: Todo with every field
- **GIVEN** a category with id `"1"`
- **WHEN** a client sends `POST /todos` with `{"title": "Write report", "description": "Q4", "status": "IN_PROGRESS", "priority": "LOW", "dueDate": "2027-01-15", "categoryId": "1"}`
- **THEN** the response is 201 and the todo holds exactly those values, with `subtasks` `[]`

#### Scenario: Read-only and unknown fields ignored
- **WHEN** a client sends `POST /todos` with `{"title": "A", "id": "99", "subtasks": [{"title": "x"}], "createdAt": "2000-01-01T00:00:00Z", "color": "red"}`
- **THEN** the response is 201, `id` is set by the app, `subtasks` is `[]`, `createdAt` is the current time, and there is no `color` field

#### Scenario: categoryId sent as a number
- **GIVEN** a category with id `"1"`
- **WHEN** a client sends `POST /todos` with `{"title": "A", "categoryId": 1}`
- **THEN** the response is 201 and `categoryId` is `"1"`

### Requirement: Default values on create
When a field is not sent (or sent as `null` for optional fields) on create, the todo SHALL get: `description` null, `status` `"TODO"`, `priority` `"MEDIUM"`, `dueDate` null, `categoryId` null, `subtasks` `[]`. (AC2)

#### Scenario: Only a title is sent
- **WHEN** a client sends `POST /todos` with `{"title": "Buy milk"}`
- **THEN** the response is 201 with `description` null, `status` `"TODO"`, `priority` `"MEDIUM"`, `dueDate` null, `categoryId` null and `subtasks` `[]`

#### Scenario: Optional fields sent as null
- **WHEN** a client sends `POST /todos` with `{"title": "Buy milk", "description": null, "dueDate": null, "categoryId": null}`
- **THEN** the response is 201 with `description`, `dueDate` and `categoryId` all null

### Requirement: Title validation
`title` SHALL be required and 1 to 100 characters after trimming, and is stored trimmed. Missing, `null`, non-string, empty or only-spaces titles get 400 `{"error": "Title is required"}`; longer titles get 400 `{"error": "Title must be 100 characters or less"}`. Applies to create and to PATCH when `title` is sent. (AC5)

#### Scenario: Missing title
- **WHEN** a client sends `POST /todos` with `{}`
- **THEN** the response is 400 with body `{"error": "Title is required"}`

#### Scenario: Title made only of spaces
- **WHEN** a client sends `POST /todos` with `{"title": "   "}`
- **THEN** the response is 400 with body `{"error": "Title is required"}`

#### Scenario: Title of 101 characters
- **WHEN** a client sends `POST /todos` with a title of 101 characters
- **THEN** the response is 400 with body `{"error": "Title must be 100 characters or less"}`

#### Scenario: Title of exactly 100 characters
- **WHEN** a client sends `POST /todos` with a title of 100 characters
- **THEN** the response is 201

#### Scenario: Title is trimmed
- **WHEN** a client sends `POST /todos` with `{"title": "  Call Bob  "}`
- **THEN** the response is 201 and `title` is `"Call Bob"`

#### Scenario: PATCH title to null
- **GIVEN** an existing todo
- **WHEN** a client sends `PATCH /todos/{id}` with `{"title": null}`
- **THEN** the response is 400 with body `{"error": "Title is required"}`

### Requirement: Status and priority validation
`status` SHALL be exactly `TODO`, `IN_PROGRESS` or `DONE`, else 400 `{"error": "Invalid status. Allowed values: TODO, IN_PROGRESS, DONE"}`. `priority` SHALL be exactly `LOW`, `MEDIUM` or `HIGH`, else 400 `{"error": "Invalid priority. Allowed values: LOW, MEDIUM, HIGH"}`. Matching is case-sensitive; `null` is invalid. (AC5)

#### Scenario: Unknown status
- **WHEN** a client sends `POST /todos` with `{"title": "A", "status": "BLOCKED"}`
- **THEN** the response is 400 with body `{"error": "Invalid status. Allowed values: TODO, IN_PROGRESS, DONE"}`

#### Scenario: Lower-case status
- **WHEN** a client sends `POST /todos` with `{"title": "A", "status": "done"}`
- **THEN** the response is 400 with body `{"error": "Invalid status. Allowed values: TODO, IN_PROGRESS, DONE"}`

#### Scenario: Unknown priority
- **WHEN** a client sends `POST /todos` with `{"title": "A", "priority": "URGENT"}`
- **THEN** the response is 400 with body `{"error": "Invalid priority. Allowed values: LOW, MEDIUM, HIGH"}`

#### Scenario: PATCH priority to null
- **GIVEN** an existing todo
- **WHEN** a client sends `PATCH /todos/{id}` with `{"priority": null}`
- **THEN** the response is 400 with body `{"error": "Invalid priority. Allowed values: LOW, MEDIUM, HIGH"}`

### Requirement: Due date validation
`dueDate` SHALL be `null` or a string in format `YYYY-MM-DD` that is a real calendar date. Any other value SHALL get 400 `{"error": "Invalid due date. Use YYYY-MM-DD"}`. Past dates are allowed. (AC5)

#### Scenario: Wrong format
- **WHEN** a client sends `POST /todos` with `{"title": "A", "dueDate": "31-12-2026"}`
- **THEN** the response is 400 with body `{"error": "Invalid due date. Use YYYY-MM-DD"}`

#### Scenario: Impossible date
- **WHEN** a client sends `POST /todos` with `{"title": "A", "dueDate": "2026-02-30"}`
- **THEN** the response is 400 with body `{"error": "Invalid due date. Use YYYY-MM-DD"}`

#### Scenario: Date with a time part
- **WHEN** a client sends `POST /todos` with `{"title": "A", "dueDate": "2026-12-31T10:00:00Z"}`
- **THEN** the response is 400 with body `{"error": "Invalid due date. Use YYYY-MM-DD"}`

#### Scenario: Leap day
- **WHEN** a client sends `POST /todos` with `{"title": "A", "dueDate": "2028-02-29"}`
- **THEN** the response is 201 and `dueDate` is `"2028-02-29"`

### Requirement: Category reference validation
`categoryId` SHALL be `null` or the id (number or string) of an existing category. Any other value SHALL get 400 `{"error": "Category does not exist"}`. Applies to create and PATCH. (AC5)

#### Scenario: Unknown categoryId on create
- **WHEN** a client sends `POST /todos` with `{"title": "A", "categoryId": "999"}`
- **THEN** the response is 400 with body `{"error": "Category does not exist"}`

#### Scenario: Unknown categoryId on PATCH
- **GIVEN** an existing todo
- **WHEN** a client sends `PATCH /todos/{id}` with `{"categoryId": 999}`
- **THEN** the response is 400 with body `{"error": "Category does not exist"}`

### Requirement: Description validation
`description` SHALL be a string or `null`; it is stored as sent. Any other JSON type SHALL get 400 `{"error": "Invalid request body"}`. (AC5)

#### Scenario: Description is a number
- **WHEN** a client sends `POST /todos` with `{"title": "A", "description": 5}`
- **THEN** the response is 400 with body `{"error": "Invalid request body"}`

### Requirement: Validation order
When a todo request has several problems, the first applicable error SHALL win in this order: invalid request body, `Todo not found`, then fields title, status, priority, dueDate, categoryId, then business-rule 409s. (AC5)

#### Scenario: Several invalid fields
- **WHEN** a client sends `POST /todos` with `{"title": "", "status": "X", "priority": "Y"}`
- **THEN** the response is 400 with body `{"error": "Title is required"}`

#### Scenario: Invalid field and unknown todo
- **WHEN** a client sends `PATCH /todos/999` with `{"status": "X"}` and todo `999` does not exist
- **THEN** the response is 404 with body `{"error": "Todo not found"}`

#### Scenario: Invalid field and business rule
- **GIVEN** a todo with one subtask that is not done
- **WHEN** a client sends `PATCH /todos/{id}` with `{"status": "DONE", "priority": "Y"}`
- **THEN** the response is 400 with body `{"error": "Invalid priority. Allowed values: LOW, MEDIUM, HIGH"}`

### Requirement: List todos
`GET /todos` SHALL respond 200 with `{"data": [...], "total": n}`, where `data` holds every todo in full shape in the order they were created and `total` is the number of todos. (AC1)

#### Scenario: Todos in creation order
- **GIVEN** todos `"First"` then `"Second"` were created
- **WHEN** a client sends `GET /todos`
- **THEN** the response is 200, `data[0].title` is `"First"`, `data[1].title` is `"Second"` and `total` is `2`

#### Scenario: No todos
- **WHEN** a client sends `GET /todos` and no todo exists
- **THEN** the response is 200 with body `{"data": [], "total": 0}`

### Requirement: Get one todo
`GET /todos/{id}` SHALL respond 200 with the todo, including its subtasks. An unknown id SHALL return 404 `{"error": "Todo not found"}`. (AC1, AC5)

#### Scenario: Existing todo
- **GIVEN** a todo with id `"1"`
- **WHEN** a client sends `GET /todos/1`
- **THEN** the response is 200 with the todo

#### Scenario: Unknown todo
- **WHEN** a client sends `GET /todos/999` and no such todo exists
- **THEN** the response is 404 with body `{"error": "Todo not found"}`

#### Scenario: Non-numeric id
- **WHEN** a client sends `GET /todos/abc`
- **THEN** the response is 404 with body `{"error": "Todo not found"}`

### Requirement: Partial update of a todo
`PATCH /todos/{id}` SHALL change only the fields sent (`title`, `description`, `status`, `priority`, `dueDate`, `categoryId`), leave all others unchanged, set `updatedAt` to the current time, keep `createdAt`, and respond 200 with the todo. Sending `null` clears `description`, `dueDate` or `categoryId`. (AC1, AC3)

#### Scenario: Only the sent field changes
- **GIVEN** a todo with title `"A"`, priority `"HIGH"` and dueDate `"2026-12-31"`
- **WHEN** a client sends `PATCH /todos/{id}` with `{"title": "B"}`
- **THEN** the response is 200 with title `"B"`, priority `"HIGH"` and dueDate `"2026-12-31"`

#### Scenario: updatedAt moves forward
- **GIVEN** a todo created at time T1
- **WHEN** a client sends `PATCH /todos/{id}` with `{"priority": "LOW"}` at a later time T2
- **THEN** `updatedAt` is T2 and `createdAt` is still T1

#### Scenario: null clears optional fields
- **GIVEN** a todo with a description, a dueDate and a categoryId
- **WHEN** a client sends `PATCH /todos/{id}` with `{"description": null, "dueDate": null, "categoryId": null}`
- **THEN** the response is 200 with `description`, `dueDate` and `categoryId` all null

#### Scenario: Empty body
- **GIVEN** an existing todo
- **WHEN** a client sends `PATCH /todos/{id}` with `{}`
- **THEN** the response is 200, no field except `updatedAt` changes

#### Scenario: Unknown todo
- **WHEN** a client sends `PATCH /todos/999` with `{"title": "B"}` and no such todo exists
- **THEN** the response is 404 with body `{"error": "Todo not found"}`

### Requirement: A todo cannot be DONE with open subtasks
Setting a todo's `status` to `DONE` while any of its subtasks has `done: false` SHALL be rejected with 409 `{"error": "Complete all subtasks first"}`, and the todo SHALL stay unchanged. (AC4, AC5)

#### Scenario: Open subtask blocks DONE
- **GIVEN** a todo with subtasks, one of which has `done: false`
- **WHEN** a client sends `PATCH /todos/{id}` with `{"status": "DONE"}`
- **THEN** the response is 409 with body `{"error": "Complete all subtasks first"}`
- **AND** `GET /todos/{id}` still shows the previous status

#### Scenario: All subtasks done
- **GIVEN** a todo whose subtasks all have `done: true`
- **WHEN** a client sends `PATCH /todos/{id}` with `{"status": "DONE"}`
- **THEN** the response is 200 and `status` is `"DONE"`

#### Scenario: No subtasks
- **GIVEN** a todo with no subtasks
- **WHEN** a client sends `PATCH /todos/{id}` with `{"status": "DONE"}`
- **THEN** the response is 200 and `status` is `"DONE"`

### Requirement: Delete a todo
`DELETE /todos/{id}` SHALL delete the todo and all its subtasks and respond 204 with no body. An unknown id SHALL return 404 `{"error": "Todo not found"}`. (AC1, AC5)

#### Scenario: Todo and subtasks deleted
- **GIVEN** a todo with id `"1"` that has subtasks
- **WHEN** a client sends `DELETE /todos/1`
- **THEN** the response is 204 with no body
- **AND** `GET /todos/1` returns 404 with body `{"error": "Todo not found"}`
- **AND** none of its subtasks remain in storage

#### Scenario: Unknown todo
- **WHEN** a client sends `DELETE /todos/999` and no such todo exists
- **THEN** the response is 404 with body `{"error": "Todo not found"}`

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
