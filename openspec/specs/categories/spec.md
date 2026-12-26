# categories Specification

## Purpose

Lets users create, list and delete categories that todos can be grouped under, with unique names and protection for categories still in use.

## Requirements

### Requirement: Create a category
`POST /categories` SHALL create a category from a JSON body with a required `name`, and respond 201 with the category `{"id": "<string>", "name": "<trimmed name>"}`. The id is set by the app. (AC1, AC2)

#### Scenario: Category created
- **WHEN** a client sends `POST /categories` with `{"name": "Work"}`
- **THEN** the response is 201 with body `{"id": "1", "name": "Work"}`

#### Scenario: Name is trimmed
- **WHEN** a client sends `POST /categories` with `{"name": "  Home  "}`
- **THEN** the response is 201 and the category `name` is `"Home"`

### Requirement: Category name is required
A category name that is missing, `null`, not a string, empty, or made only of spaces SHALL be rejected with 400 `{"error": "Category name is required"}`. (AC5)

#### Scenario: Missing name
- **WHEN** a client sends `POST /categories` with `{}`
- **THEN** the response is 400 with body `{"error": "Category name is required"}`

#### Scenario: Name made only of spaces
- **WHEN** a client sends `POST /categories` with `{"name": "   "}`
- **THEN** the response is 400 with body `{"error": "Category name is required"}`

### Requirement: Category names are unique, not case-sensitive
Creating a category whose trimmed name equals an existing category name, compared without regard to case, SHALL be rejected with 409 `{"error": "Category already exists"}`. (AC1, AC5)

#### Scenario: Duplicate name in a different case
- **GIVEN** a category named `"Work"` exists
- **WHEN** a client sends `POST /categories` with `{"name": "work"}`
- **THEN** the response is 409 with body `{"error": "Category already exists"}`

#### Scenario: Duplicate name with surrounding spaces
- **GIVEN** a category named `"Work"` exists
- **WHEN** a client sends `POST /categories` with `{"name": " WORK "}`
- **THEN** the response is 409 with body `{"error": "Category already exists"}`

### Requirement: List categories
`GET /categories` SHALL respond 200 with `{"data": [...]}` holding every category in the order they were created. (AC1)

#### Scenario: Categories listed in creation order
- **GIVEN** categories `"Work"` then `"Home"` were created
- **WHEN** a client sends `GET /categories`
- **THEN** the response is 200 with body `{"data": [{"id": "1", "name": "Work"}, {"id": "2", "name": "Home"}]}`

#### Scenario: No categories
- **WHEN** a client sends `GET /categories` and no category exists
- **THEN** the response is 200 with body `{"data": []}`

### Requirement: Delete a category
`DELETE /categories/{id}` SHALL delete an unused category and respond 204 with no body. An unknown id SHALL return 404 `{"error": "Category not found"}`. (AC1, AC5)

#### Scenario: Unused category deleted
- **GIVEN** a category with id `"1"` that no todo uses
- **WHEN** a client sends `DELETE /categories/1`
- **THEN** the response is 204 with no body
- **AND** `GET /categories` no longer lists it

#### Scenario: Unknown category
- **WHEN** a client sends `DELETE /categories/999` and no such category exists
- **THEN** the response is 404 with body `{"error": "Category not found"}`

### Requirement: A category in use cannot be deleted
Deleting a category that any todo references through `categoryId` SHALL be rejected with 409 `{"error": "Category is in use"}`, and the category SHALL remain. (AC4, AC5)

#### Scenario: Category used by a todo
- **GIVEN** a category with id `"1"` and a todo with `categoryId` `"1"`
- **WHEN** a client sends `DELETE /categories/1`
- **THEN** the response is 409 with body `{"error": "Category is in use"}`
- **AND** the category is still listed by `GET /categories`

#### Scenario: Category freed after the todo moves away
- **GIVEN** a category with id `"1"` whose only todo was patched to `categoryId: null`
- **WHEN** a client sends `DELETE /categories/1`
- **THEN** the response is 204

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
