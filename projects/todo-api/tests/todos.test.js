import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../src/errors.js';
import { makeApp } from './helpers.js';

const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

afterEach(() => vi.useRealTimers());

describe('todos - create and defaults', () => {
  it('matches the ticket example shape and key order', async () => {
    const { app } = makeApp();
    const res = await request(app).post('/todos').send({ title: 'Prepare demo', priority: 'HIGH', dueDate: '2026-12-31' });
    expect(res.status).toBe(201);
    expect(Object.keys(res.body)).toEqual([
      'id', 'title', 'description', 'status', 'priority', 'dueDate', 'categoryId', 'subtasks', 'createdAt', 'updatedAt',
    ]);
    expect(res.body).toMatchObject({
      id: '1', title: 'Prepare demo', description: null, status: 'TODO', priority: 'HIGH',
      dueDate: '2026-12-31', categoryId: null, subtasks: [],
    });
    expect(res.body.createdAt).toMatch(TIMESTAMP);
    expect(res.body.updatedAt).toBe(res.body.createdAt);
  });

  it('stores every field', async () => {
    const { app } = makeApp();
    await request(app).post('/categories').send({ name: 'Work' });
    const body = { title: 'Write report', description: 'Q4', status: 'IN_PROGRESS', priority: 'LOW', dueDate: '2027-01-15', categoryId: '1' };
    const res = await request(app).post('/todos').send(body);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ ...body, subtasks: [] });
  });

  it('applies defaults and accepts nulls for optional fields', async () => {
    const { app } = makeApp();
    const expected = { description: null, status: 'TODO', priority: 'MEDIUM', dueDate: null, categoryId: null, subtasks: [] };
    expect((await request(app).post('/todos').send({ title: 'Buy milk' })).body).toMatchObject(expected);
    const res = await request(app).post('/todos').send({ title: 'Buy milk', description: null, dueDate: null, categoryId: null });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject(expected);
  });

  it('ignores read-only and unknown fields', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-26T05:00:00.123Z'));
    const { app } = makeApp();
    const res = await request(app).post('/todos').send({
      title: 'A', id: '99', subtasks: [{ title: 'x' }], createdAt: '2000-01-01T00:00:00Z', color: 'red',
    });
    expect(res.status).toBe(201);
    expect(res.body.id).toBe('1');
    expect(res.body.subtasks).toEqual([]);
    expect(res.body.createdAt).toBe('2026-12-26T05:00:00Z');
    expect(res.body).not.toHaveProperty('color');
  });

  it('accepts categoryId as a number', async () => {
    const { app } = makeApp();
    await request(app).post('/categories').send({ name: 'Work' });
    const res = await request(app).post('/todos').send({ title: 'A', categoryId: 1 });
    expect(res.status).toBe(201);
    expect(res.body.categoryId).toBe('1');
  });

  it('trims the title and accepts 100 characters', async () => {
    const { app } = makeApp();
    expect((await request(app).post('/todos').send({ title: '  Call Bob  ' })).body.title).toBe('Call Bob');
    expect((await request(app).post('/todos').send({ title: 'a'.repeat(100) })).status).toBe(201);
  });

  it('accepts a leap day', async () => {
    const { app } = makeApp();
    const res = await request(app).post('/todos').send({ title: 'A', dueDate: '2028-02-29' });
    expect(res.status).toBe(201);
    expect(res.body.dueDate).toBe('2028-02-29');
  });
});

describe('todos - validation', () => {
  it.each([
    [{}, messages.titleRequired],
    [{ title: '   ' }, messages.titleRequired],
    [{ title: 'a'.repeat(101) }, messages.titleTooLong],
    [{ title: 'A', status: 'BLOCKED' }, messages.invalidStatus],
    [{ title: 'A', status: 'done' }, messages.invalidStatus],
    [{ title: 'A', status: null }, messages.invalidStatus],
    [{ title: 'A', priority: 'URGENT' }, messages.invalidPriority],
    [{ title: 'A', dueDate: '31-12-2026' }, messages.invalidDueDate],
    [{ title: 'A', dueDate: '2026-02-30' }, messages.invalidDueDate],
    [{ title: 'A', dueDate: '2026-12-31T10:00:00Z' }, messages.invalidDueDate],
    [{ title: 'A', categoryId: '999' }, messages.categoryDoesNotExist],
    [{ title: 'A', categoryId: true }, messages.categoryDoesNotExist],
    [{ title: 'A', description: 5 }, messages.invalidRequestBody],
    [{ title: '', status: 'X', priority: 'Y' }, messages.titleRequired],
    [{ title: 'A', status: 'X', priority: 'Y' }, messages.invalidStatus],
    [{ title: 'A', priority: 'Y', dueDate: 'x', categoryId: '9' }, messages.invalidPriority],
  ])('POST %j -> 400', async (body, message) => {
    const { app } = makeApp();
    const res = await request(app).post('/todos').send(body);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: message });
  });

  it.each([
    [{ title: null }, messages.titleRequired],
    [{ priority: null }, messages.invalidPriority],
    [{ categoryId: 999 }, messages.categoryDoesNotExist],
  ])('PATCH %j -> 400', async (body, message) => {
    const { app } = makeApp();
    await request(app).post('/todos').send({ title: 'A' });
    const res = await request(app).patch('/todos/1').send(body);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: message });
  });

  it('reports Todo not found before field errors', async () => {
    const { app } = makeApp();
    const res = await request(app).patch('/todos/999').send({ status: 'X' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: messages.todoNotFound });
  });
});

describe('todos - list, get, delete', () => {
  it('lists todos in creation order with total', async () => {
    const { app } = makeApp();
    expect((await request(app).get('/todos')).body).toEqual({ data: [], total: 0 });
    await request(app).post('/todos').send({ title: 'First' });
    await request(app).post('/todos').send({ title: 'Second' });
    await request(app).post('/todos/1/subtasks').send({ title: 'Sub' });
    const res = await request(app).get('/todos');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.data.map((todo) => todo.title)).toEqual(['First', 'Second']);
    expect(res.body.data[0].subtasks).toEqual([{ id: '1', title: 'Sub', done: false }]);
    expect(res.body.data[1].subtasks).toEqual([]);
  });

  it('gets one todo', async () => {
    const { app } = makeApp();
    const created = await request(app).post('/todos').send({ title: 'A' });
    const res = await request(app).get('/todos/1');
    expect(res.status).toBe(200);
    expect(res.body).toEqual(created.body);
  });

  it.each(['999', 'abc'])('returns 404 for GET /todos/%s', async (id) => {
    const { app } = makeApp();
    const res = await request(app).get(`/todos/${id}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: messages.todoNotFound });
  });

  it('deletes a todo with its subtasks and never reuses ids', async () => {
    const { app, db } = makeApp();
    await request(app).post('/todos').send({ title: 'A' });
    await request(app).post('/todos').send({ title: 'B' });
    await request(app).post('/todos/2/subtasks').send({ title: 'Sub' });
    const res = await request(app).delete('/todos/2');
    expect(res.status).toBe(204);
    expect(res.text).toBe('');
    expect((await request(app).get('/todos/2')).status).toBe(404);
    expect(db.prepare('SELECT COUNT(*) AS n FROM subtasks').get().n).toBe(0);
    expect((await request(app).post('/todos').send({ title: 'C' })).body.id).toBe('3');
  });

  it('returns 404 when deleting an unknown todo', async () => {
    const { app } = makeApp();
    const res = await request(app).delete('/todos/999');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: messages.todoNotFound });
  });
});

describe('todos - PATCH', () => {
  it('changes only the sent field', async () => {
    const { app } = makeApp();
    await request(app).post('/todos').send({ title: 'A', priority: 'HIGH', dueDate: '2026-12-31' });
    const res = await request(app).patch('/todos/1').send({ title: 'B' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: 'B', priority: 'HIGH', dueDate: '2026-12-31' });
  });

  it('moves updatedAt forward and keeps createdAt', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-26T05:00:00Z'));
    const { app } = makeApp();
    await request(app).post('/todos').send({ title: 'A' });
    vi.setSystemTime(new Date('2026-12-26T06:30:00Z'));
    const res = await request(app).patch('/todos/1').send({ priority: 'LOW' });
    expect(res.body.createdAt).toBe('2026-12-26T05:00:00Z');
    expect(res.body.updatedAt).toBe('2026-12-26T06:30:00Z');
  });

  it('clears optional fields with null', async () => {
    const { app } = makeApp();
    await request(app).post('/categories').send({ name: 'Work' });
    await request(app).post('/todos').send({ title: 'A', description: 'd', dueDate: '2026-12-31', categoryId: '1' });
    const res = await request(app).patch('/todos/1').send({ description: null, dueDate: null, categoryId: null });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ description: null, dueDate: null, categoryId: null });
  });

  it('with an empty body changes only updatedAt', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-26T05:00:00Z'));
    const { app } = makeApp();
    const created = (await request(app).post('/todos').send({ title: 'A' })).body;
    vi.setSystemTime(new Date('2026-12-26T05:00:05Z'));
    const res = await request(app).patch('/todos/1').send({});
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ...created, updatedAt: '2026-12-26T05:00:05Z' });
  });

  it('returns 404 for an unknown todo', async () => {
    const { app } = makeApp();
    const res = await request(app).patch('/todos/999').send({ title: 'B' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: messages.todoNotFound });
  });
});

describe('todos - DONE rule', () => {
  it('refuses DONE while a subtask is open and leaves the todo unchanged', async () => {
    const { app } = makeApp();
    await request(app).post('/todos').send({ title: 'A' });
    await request(app).post('/todos/1/subtasks').send({ title: 'S1' });
    await request(app).post('/todos/1/subtasks').send({ title: 'S2' });
    await request(app).patch('/todos/1/subtasks/1').send({ done: true });
    const before = (await request(app).get('/todos/1')).body;
    const res = await request(app).patch('/todos/1').send({ status: 'DONE', title: 'Changed' });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: messages.completeSubtasksFirst });
    expect((await request(app).get('/todos/1')).body).toEqual(before);
  });

  it('gives a field error before the business rule', async () => {
    const { app } = makeApp();
    await request(app).post('/todos').send({ title: 'A' });
    await request(app).post('/todos/1/subtasks').send({ title: 'S1' });
    const res = await request(app).patch('/todos/1').send({ status: 'DONE', priority: 'Y' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: messages.invalidPriority });
  });

  it('allows DONE when all subtasks are done or there are none', async () => {
    const { app } = makeApp();
    await request(app).post('/todos').send({ title: 'A' });
    await request(app).post('/todos').send({ title: 'B' });
    await request(app).post('/todos/1/subtasks').send({ title: 'S1' });
    await request(app).patch('/todos/1/subtasks/1').send({ done: true });
    for (const id of ['1', '2']) {
      const res = await request(app).patch(`/todos/${id}`).send({ status: 'DONE' });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('DONE');
    }
  });
});
