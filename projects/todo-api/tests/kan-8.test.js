import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { messages } from '../src/errors.js';
import { makeApp } from './helpers.js';

let app;
let db;

beforeEach(() => {
  ({ app, db } = makeApp());
});

afterEach(() => {
  db.close();
});

const post = (url, body) => request(app).post(url).send(body);
const get = (url) => request(app).get(url);
const del = (url) => request(app).delete(url);

function expectError(res, status, message) {
  expect(res.status).toBe(status);
  expect(res.body).toEqual({ error: message });
  expect(res.headers['content-type']).toMatch(/application\/json/);
}

describe('AC1 - GET /categories/{id} returns 200 and the category with the same fields as POST /categories', () => {
  it('returns 200 with exactly {"id": "1", "name": "Work"} as in the ticket example', async () => {
    const created = await post('/categories', { name: 'Work' });
    expect(created.status).toBe(201);
    expect(created.body).toEqual({ id: '1', name: 'Work' });

    const res = await get('/categories/1');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(res.body).toEqual({ id: '1', name: 'Work' });
  });

  it('returns the same fields, in the same order, as the POST /categories response', async () => {
    const created = await post('/categories', { name: 'Work' });
    const res = await get(`/categories/${created.body.id}`);
    expect(res.body).toEqual(created.body);
    expect(Object.keys(res.body)).toEqual(Object.keys(created.body));
    expect(Object.keys(res.body)).toEqual(['id', 'name']);
    expect(typeof res.body.id).toBe('string');
  });

  it('returns the trimmed stored name', async () => {
    const created = await post('/categories', { name: '  Home  ' });
    expect(created.body).toEqual({ id: '1', name: 'Home' });
    const res = await get('/categories/1');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: '1', name: 'Home' });
  });

  it('returns the requested category when several exist', async () => {
    await post('/categories', { name: 'Work' });
    await post('/categories', { name: 'Home' });
    await post('/categories', { name: 'Gym' });
    const res = await get('/categories/2');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: '2', name: 'Home' });
  });

  it('does not change GET /categories (the list)', async () => {
    await post('/categories', { name: 'Work' });
    await post('/categories', { name: 'Home' });
    const res = await get('/categories');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [{ id: '1', name: 'Work' }, { id: '2', name: 'Home' }] });
  });
});

describe('AC2 - An id that matches no category returns 404 with the exact message "Category not found"', () => {
  it('GET /categories/999 returns 404 when no category exists at all', async () => {
    expectError(await get('/categories/999'), 404, messages.categoryNotFound);
  });

  it('GET /categories/999 returns 404 when other categories exist', async () => {
    await post('/categories', { name: 'Work' });
    expectError(await get('/categories/999'), 404, messages.categoryNotFound);
  });

  it('uses the exact message text "Category not found"', async () => {
    const res = await get('/categories/999');
    expect(res.body).toEqual({ error: 'Category not found' });
  });

  it.each(['abc', '0', '01', '-1', '1.5', '1e3', '%20'])(
    'GET /categories/%s (not a valid id) returns 404 Category not found',
    async (id) => {
      await post('/categories', { name: 'Work' });
      expectError(await get(`/categories/${id}`), 404, messages.categoryNotFound);
    },
  );

  it('a very large id returns 404 Category not found', async () => {
    expectError(await get('/categories/99999999999999999999'), 404, messages.categoryNotFound);
  });
});

describe('AC3 - A deleted category returns 404 "Category not found"', () => {
  it('after DELETE /categories/1 returns 204, GET /categories/1 returns 404', async () => {
    await post('/categories', { name: 'Work' });
    expect((await get('/categories/1')).status).toBe(200);

    const deleted = await del('/categories/1');
    expect(deleted.status).toBe(204);

    expectError(await get('/categories/1'), 404, messages.categoryNotFound);
  });

  it('deleting one category leaves the others readable', async () => {
    await post('/categories', { name: 'Work' });
    await post('/categories', { name: 'Home' });
    expect((await del('/categories/1')).status).toBe(204);

    expectError(await get('/categories/1'), 404, messages.categoryNotFound);
    const res = await get('/categories/2');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: '2', name: 'Home' });
  });
});
