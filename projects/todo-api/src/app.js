import express from 'express';
import { HttpError, errorHandler, messages, notFoundHandler } from './errors.js';
import { isPlainObject } from './validation.js';
import { categoriesRouter } from './routes/categories.js';
import { todosRouter } from './routes/todos.js';
import { subtasksRouter } from './routes/subtasks.js';

function requireObjectBody(req, res, next) {
  if (req.body === undefined) {
    req.body = {};
    return next();
  }
  if (!isPlainObject(req.body)) return next(new HttpError(400, messages.invalidRequestBody));
  return next();
}

export function createApp({ db }) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb', strict: false }));
  app.use(requireObjectBody);
  app.use('/categories', categoriesRouter(db));
  app.use('/todos/:id/subtasks', subtasksRouter(db));
  app.use('/todos', todosRouter(db));
  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
