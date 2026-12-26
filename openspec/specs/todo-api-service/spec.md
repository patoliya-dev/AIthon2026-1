# todo-api-service Specification

## Purpose

Defines the behaviour shared by every endpoint of the todo API: error format, request body handling, ids, persistence, and how the app is installed, started and tested.

## Requirements

### Requirement: Error response format
Every error response SHALL have a JSON body `{"error": "<message>"}` with the exact message and status code listed in the ticket. Unknown routes SHALL return 404 `{"error": "Not found"}`. Unexpected failures SHALL return 500 `{"error": "Internal server error"}` with no stack trace. (AC5)

#### Scenario: Error body has a single error field
- **WHEN** a client sends `GET /todos/999` and no such todo exists
- **THEN** the response is 404 with body exactly `{"error": "Todo not found"}`

#### Scenario: Unknown route
- **WHEN** a client sends `GET /nothing-here`
- **THEN** the response is 404 with body `{"error": "Not found"}`

### Requirement: Invalid request body
A request body that is not valid JSON, or is valid JSON but not an object (array, string, number, `null`), SHALL be rejected with 400 `{"error": "Invalid request body"}` on every endpoint that reads a body. A missing body SHALL be treated as an empty object. (AC5)

#### Scenario: Malformed JSON
- **WHEN** a client sends `POST /todos` with header `Content-Type: application/json` and body `{"title": `
- **THEN** the response is 400 with body `{"error": "Invalid request body"}`

#### Scenario: JSON array body
- **WHEN** a client sends `POST /categories` with body `[]`
- **THEN** the response is 400 with body `{"error": "Invalid request body"}`

#### Scenario: Malformed JSON on PATCH
- **WHEN** a client sends `PATCH /todos/1/subtasks/1` with an invalid JSON body
- **THEN** the response is 400 with body `{"error": "Invalid request body"}`

#### Scenario: Missing body
- **WHEN** a client sends `POST /todos` with no body
- **THEN** the response is 400 with body `{"error": "Title is required"}`

### Requirement: Ids
Todo, category and subtask ids SHALL be set by the app, returned as strings of positive integers, unique per resource type, and never reused after a delete. A path id that matches no record SHALL get that resource's 404. (AC1)

#### Scenario: Ids are strings
- **WHEN** a client creates a todo and a category
- **THEN** both `id` values are JSON strings such as `"1"`

#### Scenario: Ids not reused
- **GIVEN** todo `"1"` and todo `"2"` were created and todo `"2"` was deleted
- **WHEN** a client creates another todo
- **THEN** its `id` is `"3"`

### Requirement: Data survives restarts
Categories, todos and subtasks SHALL be stored in a file on disk that needs no separate server, so that all data is still there after the app stops and starts again. (AC6)

#### Scenario: Restart keeps data
- **GIVEN** the app created a category, a todo with that category and a subtask, using a database file
- **WHEN** the app is stopped and started again on the same file
- **THEN** `GET /categories` and `GET /todos` return the same records with the same ids, values and timestamps

### Requirement: Install, start and test from a fresh clone
From a fresh clone, one command SHALL install dependencies and start the app on port 8080, and one command SHALL run the automated tests. Both commands SHALL be in the app README. The tests SHALL cover AC1 to AC5 and all pass. (AC7, AC8)

#### Scenario: One command to install and start
- **GIVEN** a fresh clone with Node.js 22.13 or later
- **WHEN** a user runs `npm install && npm start` in `projects/todo-api/`
- **THEN** the app answers `GET http://localhost:8080/todos` with 200

#### Scenario: One command to test
- **WHEN** a user runs `npm test` in `projects/todo-api/` after installing
- **THEN** every test passes, none is skipped, and the command exits 0

#### Scenario: README documents both commands
- **WHEN** a user opens `projects/todo-api/README.md`
- **THEN** it shows the install-and-start command (port 8080) and the test command
