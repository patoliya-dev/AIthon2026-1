import { HttpError, messages } from '../errors.js';
import { inTransaction } from '../db.js';
import { getTodo, requireTodoRow, touchTodo } from './todos.js';

export function requireSubtaskRow(db, todoId, subtaskId) {
  const row = db
    .prepare('SELECT id, title, done FROM subtasks WHERE id = ? AND todo_id = ?')
    .get(subtaskId, todoId);
  if (!row) throw new HttpError(404, messages.subtaskNotFound);
  return row;
}

export function addSubtask(db, todoId, title) {
  return inTransaction(db, () => {
    const todo = requireTodoRow(db, todoId);
    if (todo.status === 'DONE') throw new HttpError(409, messages.todoAlreadyDone);
    db.prepare('INSERT INTO subtasks (todo_id, title, done) VALUES (?, ?, 0)').run(todoId, title);
    touchTodo(db, todoId);
    return getTodo(db, todoId);
  });
}

export function updateSubtask(db, todoId, subtaskId, changes) {
  return inTransaction(db, () => {
    const todo = requireTodoRow(db, todoId);
    const subtask = requireSubtaskRow(db, todoId, subtaskId);
    const reopening = changes.done === false && subtask.done === 1;
    if (reopening && todo.status === 'DONE') throw new HttpError(409, messages.todoAlreadyDone);
    if (changes.title !== undefined) {
      db.prepare('UPDATE subtasks SET title = ? WHERE id = ?').run(changes.title, subtaskId);
    }
    if (changes.done !== undefined) {
      db.prepare('UPDATE subtasks SET done = ? WHERE id = ?').run(changes.done ? 1 : 0, subtaskId);
    }
    touchTodo(db, todoId);
    return getTodo(db, todoId);
  });
}

export function deleteSubtask(db, todoId, subtaskId) {
  inTransaction(db, () => {
    requireTodoRow(db, todoId);
    requireSubtaskRow(db, todoId, subtaskId);
    db.prepare('DELETE FROM subtasks WHERE id = ?').run(subtaskId);
    touchTodo(db, todoId);
  });
}
