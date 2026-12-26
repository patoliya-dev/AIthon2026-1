import { HttpError, messages } from './errors.js';

export const STATUSES = Object.freeze(['TODO', 'IN_PROGRESS', 'DONE']);
export const PRIORITIES = Object.freeze(['LOW', 'MEDIUM', 'HIGH']);

const MAX_TITLE_LENGTH = 100;
const ID_PATTERN = /^[1-9]\d*$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const badRequest = (message) => new HttpError(400, message);

export function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateTitle(value) {
  if (typeof value !== 'string') throw badRequest(messages.titleRequired);
  const title = value.trim();
  if (title.length === 0) throw badRequest(messages.titleRequired);
  if ([...title].length > MAX_TITLE_LENGTH) throw badRequest(messages.titleTooLong);
  return title;
}

export function validateCategoryName(value) {
  if (typeof value !== 'string') throw badRequest(messages.categoryNameRequired);
  const name = value.trim();
  if (name.length === 0) throw badRequest(messages.categoryNameRequired);
  return name;
}

export function validateStatus(value) {
  if (!STATUSES.includes(value)) throw badRequest(messages.invalidStatus);
  return value;
}

export function validatePriority(value) {
  if (!PRIORITIES.includes(value)) throw badRequest(messages.invalidPriority);
  return value;
}

function isRealDate(year, month, day) {
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

export function validateDueDate(value) {
  if (value === null) return null;
  if (typeof value !== 'string') throw badRequest(messages.invalidDueDate);
  const match = DATE_PATTERN.exec(value);
  if (!match) throw badRequest(messages.invalidDueDate);
  const [, year, month, day] = match.map(Number);
  if (!isRealDate(year, month, day)) throw badRequest(messages.invalidDueDate);
  return value;
}

export function validateDescription(value) {
  if (value === null || typeof value === 'string') return value;
  throw badRequest(messages.invalidRequestBody);
}

/** Returns the category id as a string, or null. Existence is checked by the caller. */
export function validateCategoryIdFormat(value) {
  if (value === null) return null;
  if (typeof value !== 'number' && typeof value !== 'string') {
    throw badRequest(messages.categoryDoesNotExist);
  }
  const id = String(value);
  if (!ID_PATTERN.test(id)) throw badRequest(messages.categoryDoesNotExist);
  return id;
}

export function validateDone(value) {
  if (typeof value !== 'boolean') throw badRequest(messages.invalidRequestBody);
  return value;
}

export function isValidId(value) {
  return typeof value === 'string' && ID_PATTERN.test(value);
}
