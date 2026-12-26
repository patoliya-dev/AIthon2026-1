export const messages = Object.freeze({
  titleRequired: 'Title is required',
  titleTooLong: 'Title must be 100 characters or less',
  invalidStatus: 'Invalid status. Allowed values: TODO, IN_PROGRESS, DONE',
  invalidPriority: 'Invalid priority. Allowed values: LOW, MEDIUM, HIGH',
  invalidDueDate: 'Invalid due date. Use YYYY-MM-DD',
  categoryDoesNotExist: 'Category does not exist',
  categoryNameRequired: 'Category name is required',
  invalidRequestBody: 'Invalid request body',
  todoNotFound: 'Todo not found',
  subtaskNotFound: 'Subtask not found',
  categoryNotFound: 'Category not found',
  categoryAlreadyExists: 'Category already exists',
  categoryInUse: 'Category is in use',
  completeSubtasksFirst: 'Complete all subtasks first',
  todoAlreadyDone: 'Todo is already done',
  notFound: 'Not found',
  internalError: 'Internal server error',
});

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

export function notFoundHandler(req, res, next) {
  next(new HttpError(404, messages.notFound));
}

function clientErrorStatus(err) {
  const status = err?.status ?? err?.statusCode;
  return Number.isInteger(status) && status >= 400 && status < 500 ? status : null;
}

// Express requires four arguments to recognise an error handler.
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: messages.invalidRequestBody });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: messages.invalidRequestBody });
  }
  if (clientErrorStatus(err) !== null) {
    // A path that cannot be URL-decoded matches no resource.
    if (err instanceof URIError) return res.status(404).json({ error: messages.notFound });
    // Other client errors from Express or body-parser (unsupported charset or encoding, ...).
    return res.status(400).json({ error: messages.invalidRequestBody });
  }
  console.error(err);
  return res.status(500).json({ error: messages.internalError });
}
