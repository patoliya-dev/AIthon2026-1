import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../src/errors.js';
import { makeApp } from './helpers.js';

// "Today" is fixed to 2026-12-26 (UTC). Only Date is faked so Supertest timers keep working.
const TODAY = '2026-12-26';

function freezeAt(iso) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(iso));
}

beforeEach(() => freezeAt(`${TODAY}T12:00:00Z`));
afterEach(() => vi.useRealTimers());

async function create(app, body) {
  const res = await request(app).post('/todos').send(body);
  expect(res.status).toBe(201);
  return res.body;
}

async function overdue(app, path = '/todos/overdue') {
  const res = await request(app).get(path);
  expect(res.status).toBe(200);
  return res.body;
}

const FIELD_ORDER = [
  'id', 'title', 'description', 'status', 'priority', 'dueDate', 'categoryId', 'subtasks', 'createdAt', 'updatedAt',
];

describe('AC1 - GET /todos/overdue returns todos due before today (UTC) that are not DONE', () => {
  it('returns TODO and IN_PROGRESS todos whose dueDate has passed', async () => {
    const { app } = makeApp();
    await create(app, { title: 'Late TODO', status: 'TODO', dueDate: '2026-12-25' });
    await create(app, { title: 'Late in progress', status: 'IN_PROGRESS', dueDate: '2026-01-01' });
    const body = await overdue(app);
    expect(body.total).toBe(2);
    expect(body.data.map((t) => t.title)).toEqual(['Late TODO', 'Late in progress']);
    expect(body.data.map((t) => t.status)).toEqual(['TODO', 'IN_PROGRESS']);
  });

  it('excludes todos due today or later', async () => {
    const { app } = makeApp();
    await create(app, { title: 'Today', dueDate: TODAY });
    await create(app, { title: 'Tomorrow', dueDate: '2026-12-27' });
    await create(app, { title: 'Next year', dueDate: '2027-01-01' });
    expect(await overdue(app)).toEqual({ data: [], total: 0 });
  });

  it('includes a todo due yesterday and very old dates', async () => {
    const { app } = makeApp();
    await create(app, { title: 'Yesterday', dueDate: '2026-12-25' });
    await create(app, { title: 'Ancient', dueDate: '1999-12-31' });
    const body = await overdue(app);
    expect(body.data.map((t) => t.title)).toEqual(['Yesterday', 'Ancient']);
    expect(body.total).toBe(2);
  });

  it('uses the UTC date at the very start of the UTC day', async () => {
    freezeAt(`${TODAY}T00:00:00Z`);
    const { app } = makeApp();
    await create(app, { title: 'Yesterday', dueDate: '2026-12-25' });
    await create(app, { title: 'Today', dueDate: TODAY });
    const body = await overdue(app);
    expect(body.data.map((t) => t.title)).toEqual(['Yesterday']);
  });

  it('uses the UTC date at the very end of the UTC day', async () => {
    freezeAt(`${TODAY}T23:59:59Z`);
    const { app } = makeApp();
    await create(app, { title: 'Yesterday', dueDate: '2026-12-25' });
    await create(app, { title: 'Today', dueDate: TODAY });
    const body = await overdue(app);
    expect(body.data.map((t) => t.title)).toEqual(['Yesterday']);
  });

  it('evaluates "today" on every request, so a todo becomes overdue once its day passes', async () => {
    const { app } = makeApp();
    await create(app, { title: 'Due today', dueDate: TODAY });
    expect((await overdue(app)).total).toBe(0);
    freezeAt('2026-12-27T00:00:00Z');
    const body = await overdue(app);
    expect(body.data.map((t) => t.title)).toEqual(['Due today']);
    expect(body.total).toBe(1);
  });

  it('works with the real clock (yesterday included, today and tomorrow excluded)', async () => {
    vi.useRealTimers();
    const day = 24 * 60 * 60 * 1000;
    const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
    const now = Date.now();
    const { app } = makeApp();
    await create(app, { title: 'Yesterday', dueDate: iso(now - day) });
    await create(app, { title: 'Today', dueDate: iso(now) });
    await create(app, { title: 'Tomorrow', dueDate: iso(now + day) });
    const body = await overdue(app);
    expect(body.data.map((t) => t.title)).toEqual(['Yesterday']);
    expect(body.total).toBe(1);
  });

  it('includes a todo that becomes overdue via PATCH of dueDate', async () => {
    const { app } = makeApp();
    await create(app, { title: 'Moved', dueDate: '2027-02-01' });
    expect((await overdue(app)).total).toBe(0);
    await request(app).patch('/todos/1').send({ dueDate: '2026-12-01' });
    expect((await overdue(app)).data.map((t) => t.title)).toEqual(['Moved']);
  });
});

describe('AC2 - todos without a due date are excluded', () => {
  it('excludes a todo whose dueDate was never set', async () => {
    const { app } = makeApp();
    await create(app, { title: 'No date' });
    expect(await overdue(app)).toEqual({ data: [], total: 0 });
  });

  it('excludes a todo created with dueDate null', async () => {
    const { app } = makeApp();
    await create(app, { title: 'Null date', status: 'TODO', dueDate: null });
    expect(await overdue(app)).toEqual({ data: [], total: 0 });
  });

  it('excludes an overdue todo once its dueDate is cleared with null', async () => {
    const { app } = makeApp();
    await create(app, { title: 'Was late', dueDate: '2026-12-01' });
    expect((await overdue(app)).total).toBe(1);
    const patch = await request(app).patch('/todos/1').send({ dueDate: null });
    expect(patch.status).toBe(200);
    expect(patch.body.dueDate).toBeNull();
    expect(await overdue(app)).toEqual({ data: [], total: 0 });
  });
});

describe('AC3 - completed (DONE) todos are excluded', () => {
  it('excludes a DONE todo with a past dueDate', async () => {
    const { app } = makeApp();
    await create(app, { title: 'Done late', status: 'DONE', dueDate: '2026-12-01' });
    await create(app, { title: 'Open late', status: 'TODO', dueDate: '2026-12-01' });
    const body = await overdue(app);
    expect(body.data.map((t) => t.title)).toEqual(['Open late']);
    expect(body.total).toBe(1);
  });

  it('drops a todo that becomes DONE via PATCH', async () => {
    const { app } = makeApp();
    await create(app, { title: 'Late', status: 'TODO', dueDate: '2026-12-25' });
    expect((await overdue(app)).total).toBe(1);
    const patch = await request(app).patch('/todos/1').send({ status: 'DONE' });
    expect(patch.status).toBe(200);
    expect(await overdue(app)).toEqual({ data: [], total: 0 });
  });

  it('returns a todo again when it is reopened from DONE', async () => {
    const { app } = makeApp();
    await create(app, { title: 'Reopened', status: 'DONE', dueDate: '2026-12-25' });
    expect((await overdue(app)).total).toBe(0);
    await request(app).patch('/todos/1').send({ status: 'IN_PROGRESS' });
    expect((await overdue(app)).data.map((t) => t.title)).toEqual(['Reopened']);
  });
});

describe('AC4 - overdue todos are returned in creation order with the correct total', () => {
  it('orders mixed todos by creation and counts only overdue ones', async () => {
    const { app } = makeApp();
    await create(app, { title: 'A', status: 'TODO', dueDate: '2026-12-20' });
    await create(app, { title: 'B', status: 'TODO' });
    await create(app, { title: 'C', status: 'DONE', dueDate: '2026-12-01' });
    await create(app, { title: 'D', status: 'IN_PROGRESS', dueDate: '2025-06-30' });
    await create(app, { title: 'E', status: 'TODO', dueDate: '2026-12-31' });
    const body = await overdue(app);
    expect(body.data[0].title).toBe('A');
    expect(body.data[1].title).toBe('D');
    expect(body.data.map((t) => t.id)).toEqual(['1', '4']);
    expect(body.total).toBe(2);
    expect(body.total).toBe(body.data.length);
  });

  it('uses creation order, not dueDate order', async () => {
    const { app } = makeApp();
    await create(app, { title: 'Newer date', dueDate: '2026-12-20' });
    await create(app, { title: 'Older date', dueDate: '2020-01-01' });
    await create(app, { title: 'Middle date', dueDate: '2024-05-05' });
    const body = await overdue(app);
    expect(body.data.map((t) => t.title)).toEqual(['Newer date', 'Older date', 'Middle date']);
    expect(body.total).toBe(3);
  });

  it('keeps creation order after an earlier todo is deleted', async () => {
    const { app } = makeApp();
    await create(app, { title: 'X', dueDate: '2026-12-01' });
    await create(app, { title: 'Y', dueDate: '2026-12-01' });
    await create(app, { title: 'Z', dueDate: '2026-12-01' });
    expect((await request(app).delete('/todos/2')).status).toBe(204);
    const body = await overdue(app);
    expect(body.data.map((t) => t.title)).toEqual(['X', 'Z']);
    expect(body.total).toBe(2);
  });

  it('returns exactly {"data": [], "total": 0} when nothing is overdue', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/todos/overdue');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [], total: 0 });
    expect(Object.keys(res.body)).toEqual(['data', 'total']);
  });
});

describe('AC5 - the endpoint follows existing response and error conventions', () => {
  it('returns each item in the full todo shape, equal to GET /todos/{id}, including subtasks', async () => {
    const { app } = makeApp();
    await request(app).post('/categories').send({ name: 'Work' });
    await create(app, {
      title: 'Late',
      description: 'Report',
      priority: 'HIGH',
      dueDate: '2026-12-24',
      categoryId: '1',
    });
    expect((await request(app).post('/todos/1/subtasks').send({ title: 'Step' })).status).toBe(201);
    const res = await request(app).get('/todos/overdue');
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/application\/json/);
    expect(Object.keys(res.body)).toEqual(['data', 'total']);
    const item = res.body.data[0];
    expect(Object.keys(item)).toEqual(FIELD_ORDER);
    const single = await request(app).get('/todos/1');
    expect(item).toEqual(single.body);
    expect(JSON.stringify(item)).toBe(JSON.stringify(single.body));
    expect(item).toMatchObject({
      id: '1',
      title: 'Late',
      description: 'Report',
      status: 'TODO',
      priority: 'HIGH',
      dueDate: '2026-12-24',
      categoryId: '1',
      subtasks: [{ id: '1', title: 'Step', done: false }],
    });
  });

  it('returns items identical to those in GET /todos', async () => {
    const { app } = makeApp();
    await create(app, { title: 'Late', dueDate: '2026-12-24' });
    await create(app, { title: 'Fine' });
    const all = (await request(app).get('/todos')).body;
    const late = await overdue(app);
    expect(late.data).toEqual([all.data[0]]);
  });

  it('is not treated as a todo id', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/todos/overdue');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: [], total: 0 });
    expect(res.body).not.toEqual({ error: messages.todoNotFound });
  });

  it('still returns 404 Todo not found for a missing or invalid todo id', async () => {
    const { app } = makeApp();
    const missing = await request(app).get('/todos/999');
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ error: messages.todoNotFound });
    const word = await request(app).get('/todos/overdues');
    expect(word.status).toBe(404);
    expect(word.body).toEqual({ error: messages.todoNotFound });
  });

  it('ignores query parameters', async () => {
    const { app } = makeApp();
    await create(app, { title: 'Late', dueDate: '2026-12-24' });
    await create(app, { title: 'Done late', status: 'DONE', dueDate: '2026-12-24' });
    const body = await overdue(app, '/todos/overdue?status=DONE&limit=0');
    expect(body.data.map((t) => t.title)).toEqual(['Late']);
    expect(body.total).toBe(1);
  });

  it('does not touch overdue routing for other methods on todos/overdue', async () => {
    const { app } = makeApp();
    const patch = await request(app).patch('/todos/overdue').send({ title: 'X' });
    expect(patch.status).toBe(404);
    expect(patch.body).toEqual({ error: messages.todoNotFound });
    const del = await request(app).delete('/todos/overdue');
    expect(del.status).toBe(404);
    expect(del.body).toEqual({ error: messages.todoNotFound });
  });

  it('returns 500 Internal server error without details on unexpected failures', async () => {
    const { app, db } = makeApp();
    db.close();
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(app).get('/todos/overdue');
    spy.mockRestore();
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: messages.internalError });
  });
});

describe('AC6 - existing functionality is not affected', () => {
  it('GET /todos still lists every todo in creation order with the correct total', async () => {
    const { app } = makeApp();
    await create(app, { title: 'Overdue', dueDate: '2026-12-01' });
    await create(app, { title: 'No date' });
    await create(app, { title: 'Done late', status: 'DONE', dueDate: '2026-12-01' });
    const res = await request(app).get('/todos');
    expect(res.status).toBe(200);
    expect(res.body.data.map((t) => t.title)).toEqual(['Overdue', 'No date', 'Done late']);
    expect(res.body.total).toBe(3);
  });

  it('GET /todos/{id} and subtask routes still work alongside the overdue route', async () => {
    const { app } = makeApp();
    await create(app, { title: 'T', dueDate: '2026-12-01' });
    const sub = await request(app).post('/todos/1/subtasks').send({ title: 'S' });
    expect(sub.status).toBe(201);
    const one = await request(app).get('/todos/1');
    expect(one.status).toBe(200);
    expect(one.body.subtasks).toEqual([{ id: '1', title: 'S', done: false }]);
    const blocked = await request(app).patch('/todos/1').send({ status: 'DONE' });
    expect(blocked.status).toBe(409);
    expect(blocked.body).toEqual({ error: messages.completeSubtasksFirst });
  });
});
