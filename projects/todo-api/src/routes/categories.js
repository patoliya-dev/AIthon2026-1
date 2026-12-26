import { Router } from 'express';
import { HttpError, messages } from '../errors.js';
import { isValidId, validateCategoryName } from '../validation.js';
import { createCategory, deleteCategory, getCategory, listCategories } from '../services/categories.js';

export function categoriesRouter(db) {
  const router = Router();

  router.post('/', (req, res) => {
    const name = validateCategoryName(req.body.name);
    res.status(201).json(createCategory(db, name));
  });

  router.get('/', (req, res) => {
    res.json({ data: listCategories(db) });
  });

  router.get('/:id', (req, res) => {
    if (!isValidId(req.params.id)) throw new HttpError(404, messages.categoryNotFound);
    res.json(getCategory(db, req.params.id));
  });

  router.delete('/:id', (req, res) => {
    if (!isValidId(req.params.id)) throw new HttpError(404, messages.categoryNotFound);
    deleteCategory(db, req.params.id);
    res.status(204).end();
  });

  return router;
}
