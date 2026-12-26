# todo-api

HTTP API for todos with categories, priorities, due dates and subtasks (KAN-6).
Data is stored in a SQLite file (`data/todo.db`), so it survives restarts. No separate database server is needed.

## Requirements

- Node.js 22.13 or later (uses the built-in `node:sqlite` module)

## Install and start (port 8080)

From this folder (`projects/todo-api/`):

```bash
npm install && npm start
```

The API listens on http://localhost:8080. Environment overrides:

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | `8080` | Port to listen on |
| `DB_PATH` | `data/todo.db` | SQLite file, relative to this folder. The folder is created if missing. |

## Test

```bash
npm test
```

Tests run on an in-memory database and need no running server.

## Endpoints

Every error response is `{"error": "<message>"}`.

| Method | Path | Success |
|---|---|---|
| POST | `/categories` | 201 and the category `{"id", "name"}` |
| GET | `/categories` | 200 and `{"data": [...]}` |
| DELETE | `/categories/{id}` | 204 |
| POST | `/todos` | 201 and the todo |
| GET | `/todos` | 200 and `{"data": [...], "total": n}`, in creation order |
| GET | `/todos/overdue` | 200 and `{"data": [...], "total": n}`: todos due before today (UTC) that are not DONE, in creation order |
| GET | `/todos/{id}` | 200 and the todo |
| PATCH | `/todos/{id}` | 200 and the todo; changes only the fields sent |
| DELETE | `/todos/{id}` | 204; also deletes its subtasks |
| POST | `/todos/{id}/subtasks` | 201 and the todo |
| PATCH | `/todos/{id}/subtasks/{subtaskId}` | 200 and the todo; changes `title` or `done` |
| DELETE | `/todos/{id}/subtasks/{subtaskId}` | 204 |

Example:

```bash
curl -s -X POST localhost:8080/todos -H 'Content-Type: application/json' \
  -d '{"title": "Prepare demo", "priority": "HIGH", "dueDate": "2026-12-31"}'
```
