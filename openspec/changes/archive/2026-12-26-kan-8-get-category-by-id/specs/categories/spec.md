## ADDED Requirements

### Requirement: Get a category by id
`GET /categories/{id}` SHALL respond 200 with the category `{"id": "<string>", "name": "<name>"}`, with the same fields in the same order as `POST /categories` returns. An id that matches no category, including the id of a deleted category or an id that is not a valid id, SHALL return 404 `{"error": "Category not found"}`. (AC1, AC2, AC3, AC4)

#### Scenario: Existing category returned
- **GIVEN** a client sent `POST /categories` with `{"name": "Work"}` and got 201 `{"id": "1", "name": "Work"}`
- **WHEN** a client sends `GET /categories/1`
- **THEN** the response is 200 with body `{"id": "1", "name": "Work"}`

#### Scenario: Trimmed name returned as stored
- **GIVEN** a category created with `{"name": "  Home  "}` has id `"1"`
- **WHEN** a client sends `GET /categories/1`
- **THEN** the response is 200 with body `{"id": "1", "name": "Home"}`

#### Scenario: Unknown category
- **WHEN** a client sends `GET /categories/999` and no such category exists
- **THEN** the response is 404 with body `{"error": "Category not found"}`

#### Scenario: Deleted category
- **GIVEN** a category with id `"1"` was deleted with `DELETE /categories/1`
- **WHEN** a client sends `GET /categories/1`
- **THEN** the response is 404 with body `{"error": "Category not found"}`

#### Scenario: Id that is not a valid id
- **WHEN** a client sends `GET /categories/abc`
- **THEN** the response is 404 with body `{"error": "Category not found"}`
