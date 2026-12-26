import { Router } from 'express';
import { HttpError, messages } from '../errors.js';
import { isValidId, validateDone, validateTitle } from '../validation.js';
import { requireTodoRow } from '../services/todos.js';
import { addSubtask, deleteSubtask, requireSubtaskRow, updateSubtask } from '../services/subtasks.js';

function resolveTodo(db, req) {
  if (!isValidId(req.params.id)) throw new HttpError(404, messages.todoNotFound);
  requireTodoRow(db, req.params.id);
  return req.params.id;
}

function resolveSubtask(db, req, todoId) {
  if (!isValidId(req.params.subtaskId)) throw new HttpError(404, messages.subtaskNotFound);
  requireSubtaskRow(db, todoId, req.params.subtaskId);
  return req.params.subtaskId;
}

function parseSubtaskPatch(body) {
  const changes = {};
  if (Object.hasOwn(body, 'title')) changes.title = validateTitle(body.title);
  if (Object.hasOwn(body, 'done')) changes.done = validateDone(body.done);
  return changes;
}

export function subtasksRouter(db) {
  const router = Router({ mergeParams: true });

  router.post('/', (req, res) => {
    const todoId = resolveTodo(db, req);
    const title = validateTitle(req.body.title);
    res.status(201).json(addSubtask(db, todoId, title));
  });

  router.patch('/:subtaskId', (req, res) => {
    const todoId = resolveTodo(db, req);
    const subtaskId = resolveSubtask(db, req, todoId);
    res.json(updateSubtask(db, todoId, subtaskId, parseSubtaskPatch(req.body)));
  });

  router.delete('/:subtaskId', (req, res) => {
    const todoId = resolveTodo(db, req);
    deleteSubtask(db, todoId, resolveSubtask(db, req, todoId));
    res.status(204).end();
  });

  return router;
}
