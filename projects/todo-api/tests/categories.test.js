import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { messages } from '../src/errors.js';
import { makeApp } from './helpers.js';

describe('categories', () => {
  it('creates a category with a trimmed name', async () => {
    const { app } = makeApp();
    const first = await request(app).post('/categories').send({ name: 'Work' });
    expect(first.status).toBe(201);
    expect(first.body).toEqual({ id: '1', name: 'Work' });
    const second = await request(app).post('/categories').send({ name: '  Home  ' });
    expect(second.body).toEqual({ id: '2', name: 'Home' });
  });

  it.each([{}, { name: '   ' }, { name: null }, { name: 4 }])('requires a name: %j', async (body) => {
    const { app } = makeApp();
    const res = await request(app).post('/categories').send(body);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: messages.categoryNameRequired });
  });

  it.each(['work', ' WORK '])('rejects duplicate name %j', async (name) => {
    const { app } = makeApp();
    await request(app).post('/categories').send({ name: 'Work' });
    const res = await request(app).post('/categories').send({ name });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: messages.categoryAlreadyExists });
  });

  it('lists categories in creation order', async () => {
    const { app } = makeApp();
    expect((await request(app).get('/categories')).body).toEqual({ data: [] });
    await request(app).post('/categories').send({ name: 'Work' });
    await request(app).post('/categories').send({ name: 'Home' });
    const res = await request(app).get('/categories');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [{ id: '1', name: 'Work' }, { id: '2', name: 'Home' }] });
  });

  it('deletes an unused category', async () => {
    const { app } = makeApp();
    await request(app).post('/categories').send({ name: 'Work' });
    const res = await request(app).delete('/categories/1');
    expect(res.status).toBe(204);
    expect(res.text).toBe('');
    expect((await request(app).get('/categories')).body).toEqual({ data: [] });
  });

  it.each(['999', 'abc'])('returns 404 for unknown category %s', async (id) => {
    const { app } = makeApp();
    const res = await request(app).delete(`/categories/${id}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: messages.categoryNotFound });
  });

  it('refuses to delete a category in use until the todo moves away', async () => {
    const { app } = makeApp();
    await request(app).post('/categories').send({ name: 'Work' });
    await request(app).post('/todos').send({ title: 'A', categoryId: '1' });
    const refused = await request(app).delete('/categories/1');
    expect(refused.status).toBe(409);
    expect(refused.body).toEqual({ error: messages.categoryInUse });
    expect((await request(app).get('/categories')).body.data).toHaveLength(1);

    await request(app).patch('/todos/1').send({ categoryId: null });
    expect((await request(app).delete('/categories/1')).status).toBe(204);
  });
});
