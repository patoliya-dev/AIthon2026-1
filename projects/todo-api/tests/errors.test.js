import { describe, expect, it } from 'vitest';
import { HttpError, messages } from '../src/errors.js';

describe('errors', () => {
  it('holds every ticket error string verbatim', () => {
    expect(Object.values(messages)).toEqual([
      'Title is required',
      'Title must be 100 characters or less',
      'Invalid status. Allowed values: TODO, IN_PROGRESS, DONE',
      'Invalid priority. Allowed values: LOW, MEDIUM, HIGH',
      'Invalid due date. Use YYYY-MM-DD',
      'Category does not exist',
      'Category name is required',
      'Invalid request body',
      'Todo not found',
      'Subtask not found',
      'Category not found',
      'Category already exists',
      'Category is in use',
      'Complete all subtasks first',
      'Todo is already done',
      'Not found',
      'Internal server error',
    ]);
  });

  it('HttpError carries status and message', () => {
    const err = new HttpError(409, messages.categoryInUse);
    expect(err.status).toBe(409);
    expect(err.message).toBe('Category is in use');
  });
});
