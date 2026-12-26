import { HttpError, messages } from '../errors.js';
import { inTransaction, nowIso } from '../db.js';

const COLUMNS = {
  title: 'title',
  description: 'description',
  status: 'status',
  priority: 'priority',
  dueDate: 'due_date',
  categoryId: 'category_id',
};

export function toSubtaskJson(row) {
  return { id: String(row.id), title: row.title, done: row.done === 1 };
}

export function toTodoJson(row, subtasks) {
  return {
    id: String(row.id),
    title: row.title,
    description: row.description,
    status: row.status,
    priority: row.priority,
    dueDate: row.due_date,
    categoryId: row.category_id === null ? null : String(row.category_id),
    subtasks: subtasks.map(toSubtaskJson),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function findTodoRow(db, id) {
  return db.prepare('SELECT * FROM todos WHERE id = ?').get(id);
}

function subtaskRows(db, todoId) {
  return db
    .prepare('SELECT id, title, done FROM subtasks WHERE todo_id = ? ORDER BY id')
    .all(todoId);
}

/** Returns the todo row or throws 404 Todo not found. */
export function requireTodoRow(db, id) {
  const row = findTodoRow(db, id);
  if (!row) throw new HttpError(404, messages.todoNotFound);
  return row;
}

export function getTodo(db, id) {
  const row = requireTodoRow(db, id);
  return toTodoJson(row, subtaskRows(db, row.id));
}

/** Serializes todo rows in order, attaching each todo's subtasks. */
function withSubtasks(db, rows) {
  const byTodo = new Map();
  for (const subtask of db.prepare('SELECT id, todo_id, title, done FROM subtasks ORDER BY id').all()) {
    const list = byTodo.get(subtask.todo_id) ?? [];
    list.push(subtask);
    byTodo.set(subtask.todo_id, list);
  }
  return rows.map((row) => toTodoJson(row, byTodo.get(row.id) ?? []));
}

export function listTodos(db) {
  return withSubtasks(db, db.prepare('SELECT * FROM todos ORDER BY id').all());
}

/** Todos due before todayUtc (YYYY-MM-DD) that are not DONE, in creation order. */
export function listOverdueTodos(db, todayUtc) {
  const rows = db
    .prepare(`SELECT * FROM todos
      WHERE due_date IS NOT NULL AND due_date < ? AND status <> 'DONE'
      ORDER BY id`)
    .all(todayUtc);
  return withSubtasks(db, rows);
}

export function createTodo(db, fields) {
  const now = nowIso();
  const { lastInsertRowid } = db
    .prepare(`INSERT INTO todos
      (title, description, status, priority, due_date, category_id, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(
      fields.title,
      fields.description,
      fields.status,
      fields.priority,
      fields.dueDate,
      fields.categoryId,
      now,
      now,
    );
  return getTodo(db, lastInsertRowid);
}

export function updateTodo(db, id, changes) {
  return inTransaction(db, () => {
    requireTodoRow(db, id);
    if (changes.status === 'DONE') {
      const open = db
        .prepare('SELECT COUNT(*) AS n FROM subtasks WHERE todo_id = ? AND done = 0')
        .get(id);
      if (open.n > 0) throw new HttpError(409, messages.completeSubtasksFirst);
    }
    // Column names come only from the fixed COLUMNS map; values are bound with ? placeholders.
    const fields = Object.keys(changes).filter((field) => Object.hasOwn(COLUMNS, field));
    const assignments = [...fields.map((field) => `${COLUMNS[field]} = ?`), 'updated_at = ?'];
    db.prepare(`UPDATE todos SET ${assignments.join(', ')} WHERE id = ?`)
      .run(...fields.map((field) => changes[field]), nowIso(), id);
    return getTodo(db, id);
  });
}

export function deleteTodo(db, id) {
  requireTodoRow(db, id);
  db.prepare('DELETE FROM todos WHERE id = ?').run(id);
}

export function touchTodo(db, id) {
  db.prepare('UPDATE todos SET updated_at = ? WHERE id = ?').run(nowIso(), id);
}
