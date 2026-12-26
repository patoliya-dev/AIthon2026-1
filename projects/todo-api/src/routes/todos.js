import { Router } from 'express';
import { HttpError, messages } from '../errors.js';
import {
  isValidId,
  validateCategoryIdFormat,
  validateDescription,
  validateDueDate,
  validatePriority,
  validateStatus,
  validateTitle,
} from '../validation.js';
import { categoryExists } from '../services/categories.js';
import {
  createTodo,
  deleteTodo,
  getTodo,
  listOverdueTodos,
  listTodos,
  requireTodoRow,
  updateTodo,
} from '../services/todos.js';

const has = (body, field) => Object.hasOwn(body, field);

function todoIdParam(req) {
  if (!isValidId(req.params.id)) throw new HttpError(404, messages.todoNotFound);
  return req.params.id;
}

function validateCategoryId(db, value) {
  const id = validateCategoryIdFormat(value);
  if (id !== null && !categoryExists(db, id)) {
    throw new HttpError(400, messages.categoryDoesNotExist);
  }
  return id;
}

/**
 * Field validators in the order fixed by the spec: title, status, priority, dueDate,
 * categoryId. description is not in that list, so it is checked last.
 */
function fieldValidators(db) {
  return [
    ['title', validateTitle],
    ['status', validateStatus],
    ['priority', validatePriority],
    ['dueDate', validateDueDate],
    ['categoryId', (value) => validateCategoryId(db, value)],
    ['description', validateDescription],
  ];
}

const CREATE_DEFAULTS = Object.freeze({
  description: null,
  status: 'TODO',
  priority: 'MEDIUM',
  dueDate: null,
  categoryId: null,
});

function parseFields(db, body) {
  const fields = {};
  for (const [field, validate] of fieldValidators(db)) {
    if (has(body, field)) fields[field] = validate(body[field]);
  }
  return fields;
}

function parseCreate(db, body) {
  // title is required on create, so it is validated even when absent from the body.
  return { ...CREATE_DEFAULTS, ...parseFields(db, { ...body, title: body.title }) };
}

export function todosRouter(db) {
  const router = Router();

  router.post('/', (req, res) => {
    res.status(201).json(createTodo(db, parseCreate(db, req.body)));
  });

  router.get('/', (req, res) => {
    const data = listTodos(db);
    res.json({ data, total: data.length });
  });

  // Registered before /:id so "overdue" is never parsed as a todo id.
  router.get('/overdue', (req, res) => {
    const todayUtc = new Date().toISOString().slice(0, 10);
    const data = listOverdueTodos(db, todayUtc);
    res.json({ data, total: data.length });
  });

  router.get('/:id', (req, res) => {
    res.json(getTodo(db, todoIdParam(req)));
  });

  router.patch('/:id', (req, res) => {
    const id = todoIdParam(req);
    requireTodoRow(db, id);
    res.json(updateTodo(db, id, parseFields(db, req.body)));
  });

  router.delete('/:id', (req, res) => {
    deleteTodo(db, todoIdParam(req));
    res.status(204).end();
  });

  return router;
}
