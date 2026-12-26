# KAN-8 - Get a single category by id

- **Key:** KAN-8
- **Type:** Story
- **Priority:** Low
- **Labels:** aithon, test

## Description (verbatim)

### USER STORY
As a user, I want to fetch a single category by its id so that I can show its details without loading the whole list.
### CURRENT BEHAVIOUR
Categories can be created (POST /categories), listed (GET /categories) and deleted (DELETE /categories/{id}). There is no way to read one category.
### EXPECTED BEHAVIOUR
Add a new endpoint:
- GET /categories/{id} - 200 and the category, in the same shape as POST /categories returns: {"id": "...", "name": "..."}
### ERROR MESSAGES
Every error uses the existing format {"error": ""}.
- 404 Category not found (no category has that id)
### EXAMPLE
```
POST /categories   {"name": "Work"}   -> 201 {"id": "1", "name": "Work"}
GET  /categories/1                      -> 200 {"id": "1", "name": "Work"}
GET  /categories/999                    -> 404 {"error": "Category not found"}
```
### OUT OF SCOPE
Updating or renaming categories, and listing a category's todos.

## Acceptance criteria (verbatim)

- AC1. GET /categories/{id} returns 200 and the category with the same fields as POST /categories.
- AC2. An id that matches no category returns 404 with the exact message "Category not found".
- AC3. A deleted category returns 404 "Category not found".
- AC4. Automated tests cover AC1 to AC3, and all existing tests pass.

## Q&A from comments

None. The ticket had no comments.
