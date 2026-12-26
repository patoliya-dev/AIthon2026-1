import { describe, expect, it } from 'vitest';
import { messages } from '../src/errors.js';
import {
  isValidId,
  validateCategoryIdFormat,
  validateCategoryName,
  validateDescription,
  validateDone,
  validateDueDate,
  validatePriority,
  validateStatus,
  validateTitle,
} from '../src/validation.js';

const expectError = (fn, status, message) => {
  try {
    fn();
  } catch (err) {
    expect(err.status).toBe(status);
    expect(err.message).toBe(message);
    return;
  }
  throw new Error('expected an error');
};

describe('validateTitle', () => {
  it('trims and accepts 100 characters', () => {
    expect(validateTitle('  Call Bob  ')).toBe('Call Bob');
    expect(validateTitle('a'.repeat(100))).toBe('a'.repeat(100));
  });

  it('rejects 101 characters', () => {
    expectError(() => validateTitle('a'.repeat(101)), 400, messages.titleTooLong);
  });

  it('counts code points, not UTF-16 units', () => {
    expect(validateTitle('😀'.repeat(100))).toHaveLength(200);
    expectError(() => validateTitle('😀'.repeat(101)), 400, messages.titleTooLong);
  });

  it.each([undefined, null, '', '   ', 5, true, {}])('rejects %j as required', (value) => {
    expectError(() => validateTitle(value), 400, messages.titleRequired);
  });
});

describe('validateCategoryName', () => {
  it('trims', () => expect(validateCategoryName('  Home ')).toBe('Home'));
  it.each([undefined, null, '', '  ', 3])('rejects %j', (value) => {
    expectError(() => validateCategoryName(value), 400, messages.categoryNameRequired);
  });
});

describe('validateStatus and validatePriority', () => {
  it('accepts allowed values', () => {
    expect(validateStatus('IN_PROGRESS')).toBe('IN_PROGRESS');
    expect(validatePriority('LOW')).toBe('LOW');
  });

  it.each(['done', 'BLOCKED', null, 1])('rejects status %j', (value) => {
    expectError(() => validateStatus(value), 400, messages.invalidStatus);
  });

  it.each(['high', 'URGENT', null])('rejects priority %j', (value) => {
    expectError(() => validatePriority(value), 400, messages.invalidPriority);
  });
});

describe('validateDueDate', () => {
  it('accepts null, real dates and leap days', () => {
    expect(validateDueDate(null)).toBeNull();
    expect(validateDueDate('2026-12-31')).toBe('2026-12-31');
    expect(validateDueDate('2028-02-29')).toBe('2028-02-29');
  });

  it.each(['2026-02-30', '2027-02-29', '2026-13-01', '31-12-2026', '2026-12-31T10:00:00Z', '', 20261231])(
    'rejects %j',
    (value) => expectError(() => validateDueDate(value), 400, messages.invalidDueDate),
  );
});

describe('validateDescription', () => {
  it('accepts strings and null as sent', () => {
    expect(validateDescription('  Q4 ')).toBe('  Q4 ');
    expect(validateDescription(null)).toBeNull();
  });

  it.each([5, true, [], {}])('rejects %j', (value) => {
    expectError(() => validateDescription(value), 400, messages.invalidRequestBody);
  });
});

describe('validateCategoryIdFormat', () => {
  it('accepts numbers, numeric strings and null', () => {
    expect(validateCategoryIdFormat(1)).toBe('1');
    expect(validateCategoryIdFormat('12')).toBe('12');
    expect(validateCategoryIdFormat(null)).toBeNull();
  });

  it.each([0, -1, 1.5, 'abc', '01', true, {}, []])('rejects %j', (value) => {
    expectError(() => validateCategoryIdFormat(value), 400, messages.categoryDoesNotExist);
  });
});

describe('validateDone', () => {
  it('accepts booleans', () => expect(validateDone(false)).toBe(false));
  it.each(['yes', 1, null])('rejects %j', (value) => {
    expectError(() => validateDone(value), 400, messages.invalidRequestBody);
  });
});

describe('isValidId', () => {
  it('matches positive integer strings only', () => {
    expect(isValidId('1')).toBe(true);
    expect(['0', 'abc', '1.5', '-1', '01'].some(isValidId)).toBe(false);
  });
});
