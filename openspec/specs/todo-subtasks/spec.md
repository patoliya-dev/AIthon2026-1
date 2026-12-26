# todo-subtasks Specification

## Purpose

Lets users break a todo into subtasks they can add, rename, tick off and remove, while keeping a DONE todo consistent with its subtasks.

## Requirements

### Requirement: Add a subtask
`POST /todos/{id}/subtasks` SHALL add a subtask `{id, title, done: false}` to the end of the todo's `subtasks` list, set the todo's `updatedAt` to the current time, and respond 201 with the whole todo. A `done` value in the body SHALL be ignored. (AC1, AC2)

#### Scenario: Subtask added
- **GIVEN** a todo with id `"1"` and status `"TODO"`
- **WHEN** a client sends `POST /todos/1/subtasks` with `{"title": "Draft slides"}`
- **THEN** the response is 201 with the todo, whose `subtasks` is `[{"id": "1", "title": "Draft slides", "done": false}]`

#### Scenario: Subtasks kept in creation order
- **GIVEN** a todo that already has subtask `"First"`
- **WHEN** a client adds subtask `"Second"`
- **THEN** the todo's `subtasks` lists `"First"` then `"Second"`

#### Scenario: done in body ignored
- **WHEN** a client sends `POST /todos/1/subtasks` with `{"title": "X", "done": true}`
- **THEN** the response is 201 and the new subtask has `done: false`

### Requirement: Subtask title validation
A subtask `title` SHALL follow the todo title rules: trimmed, stored trimmed, 1 to 100 characters. Missing, `null`, non-string or only-spaces titles get 400 `{"error": "Title is required"}`; longer titles get 400 `{"error": "Title must be 100 characters or less"}`. Applies to POST and to PATCH when `title` is sent. (AC5)

#### Scenario: Missing subtask title
- **WHEN** a client sends `POST /todos/1/subtasks` with `{}`
- **THEN** the response is 400 with body `{"error": "Title is required"}`

#### Scenario: Subtask title too long
- **WHEN** a client sends `PATCH /todos/1/subtasks/1` with a title of 101 characters
- **THEN** the response is 400 with body `{"error": "Title must be 100 characters or less"}`

### Requirement: Update a subtask
`PATCH /todos/{id}/subtasks/{subtaskId}` SHALL change only `title` and/or `done` when sent, set the todo's `updatedAt` to the current time, and respond 200 with the whole todo. `done` SHALL be a boolean; any other value gets 400 `{"error": "Invalid request body"}`. Other fields are ignored. (AC1, AC3, AC5)

#### Scenario: Mark a subtask done
- **GIVEN** todo `"1"` with subtask `"1"` that has `done: false`
- **WHEN** a client sends `PATCH /todos/1/subtasks/1` with `{"done": true}`
- **THEN** the response is 200 with the todo, where subtask `"1"` has `done: true` and an unchanged title

#### Scenario: Rename a subtask
- **WHEN** a client sends `PATCH /todos/1/subtasks/1` with `{"title": "New name"}`
- **THEN** the response is 200 and subtask `"1"` has title `"New name"` and an unchanged `done`

#### Scenario: done is not a boolean
- **WHEN** a client sends `PATCH /todos/1/subtasks/1` with `{"done": "yes"}`
- **THEN** the response is 400 with body `{"error": "Invalid request body"}`

### Requirement: Delete a subtask
`DELETE /todos/{id}/subtasks/{subtaskId}` SHALL remove the subtask, set the todo's `updatedAt` to the current time, and respond 204 with no body. Deleting a subtask of a DONE todo is allowed. (AC1)

#### Scenario: Subtask deleted
- **GIVEN** todo `"1"` with subtask `"1"`
- **WHEN** a client sends `DELETE /todos/1/subtasks/1`
- **THEN** the response is 204 with no body
- **AND** `GET /todos/1` no longer lists subtask `"1"`

### Requirement: Unknown todo or subtask
Subtask endpoints SHALL return 404 `{"error": "Todo not found"}` when the todo does not exist, and 404 `{"error": "Subtask not found"}` when the subtask does not exist or belongs to a different todo. `Todo not found` wins when both are unknown. (AC5)

#### Scenario: Unknown todo
- **WHEN** a client sends `POST /todos/999/subtasks` with `{"title": "X"}` and todo `999` does not exist
- **THEN** the response is 404 with body `{"error": "Todo not found"}`

#### Scenario: Unknown subtask
- **WHEN** a client sends `PATCH /todos/1/subtasks/999` with `{"done": true}` and subtask `999` does not exist
- **THEN** the response is 404 with body `{"error": "Subtask not found"}`

#### Scenario: Subtask of another todo
- **GIVEN** subtask `"5"` belongs to todo `"2"`
- **WHEN** a client sends `DELETE /todos/1/subtasks/5`
- **THEN** the response is 404 with body `{"error": "Subtask not found"}`

### Requirement: Subtask validation order
When a subtask request has several problems, the first applicable error SHALL win in this order: invalid request body, `Todo not found`, `Subtask not found`, title, done, then `Todo is already done`. (AC5)

#### Scenario: Invalid title on a DONE todo
- **GIVEN** todo `"1"` with status `"DONE"`
- **WHEN** a client sends `POST /todos/1/subtasks` with `{"title": ""}`
- **THEN** the response is 400 with body `{"error": "Title is required"}`

### Requirement: A DONE todo cannot get a new or reopened subtask
For a todo with status `DONE`, adding a subtask, or setting `done: false` on a subtask, SHALL be rejected with 409 `{"error": "Todo is already done"}` and nothing SHALL change. Renaming a subtask or deleting one is still allowed. (AC4, AC5)

#### Scenario: New subtask on a DONE todo
- **GIVEN** todo `"1"` with status `"DONE"`
- **WHEN** a client sends `POST /todos/1/subtasks` with `{"title": "Late item"}`
- **THEN** the response is 409 with body `{"error": "Todo is already done"}`

#### Scenario: Reopen a subtask on a DONE todo
- **GIVEN** todo `"1"` with status `"DONE"` and subtask `"1"` with `done: true`
- **WHEN** a client sends `PATCH /todos/1/subtasks/1` with `{"done": false}`
- **THEN** the response is 409 with body `{"error": "Todo is already done"}`
- **AND** subtask `"1"` still has `done: true`

#### Scenario: Rename a subtask on a DONE todo
- **GIVEN** todo `"1"` with status `"DONE"` and subtask `"1"`
- **WHEN** a client sends `PATCH /todos/1/subtasks/1` with `{"title": "Renamed"}`
- **THEN** the response is 200 and the subtask title is `"Renamed"`

#### Scenario: Allowed again after leaving DONE
- **GIVEN** todo `"1"` was patched from `"DONE"` to `"IN_PROGRESS"`
- **WHEN** a client sends `POST /todos/1/subtasks` with `{"title": "Late item"}`
- **THEN** the response is 201
