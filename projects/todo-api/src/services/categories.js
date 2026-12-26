import { HttpError, messages } from '../errors.js';

export function toCategoryJson(row) {
  return { id: String(row.id), name: row.name };
}

export function listCategories(db) {
  return db.prepare('SELECT id, name FROM categories ORDER BY id').all().map(toCategoryJson);
}

export function categoryExists(db, id) {
  return db.prepare('SELECT 1 FROM categories WHERE id = ?').get(id) !== undefined;
}

export function getCategory(db, id) {
  const row = db.prepare('SELECT id, name FROM categories WHERE id = ?').get(id);
  if (!row) throw new HttpError(404, messages.categoryNotFound);
  return toCategoryJson(row);
}

export function createCategory(db, name) {
  const nameKey = name.toLowerCase();
  const existing = db.prepare('SELECT 1 FROM categories WHERE name_key = ?').get(nameKey);
  if (existing) throw new HttpError(409, messages.categoryAlreadyExists);
  const { lastInsertRowid } = db
    .prepare('INSERT INTO categories (name, name_key) VALUES (?, ?)')
    .run(name, nameKey);
  return toCategoryJson({ id: lastInsertRowid, name });
}

export function deleteCategory(db, id) {
  if (!categoryExists(db, id)) throw new HttpError(404, messages.categoryNotFound);
  const inUse = db.prepare('SELECT 1 FROM todos WHERE category_id = ? LIMIT 1').get(id);
  if (inUse) throw new HttpError(409, messages.categoryInUse);
  db.prepare('DELETE FROM categories WHERE id = ?').run(id);
}
