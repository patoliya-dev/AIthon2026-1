import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../src/errors.js';
import { makeApp } from './helpers.js';

const appRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TIMESTAMP = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const TODO_KEYS = [
  'id', 'title', 'description', 'status', 'priority',
  'dueDate', 'categoryId', 'subtasks', 'createdAt', 'updatedAt',
];

let app;
let db;

beforeEach(() => {
  ({ app, db } = makeApp());
});

afterEach(() => {
  vi.useRealTimers();
  db.close();
});

const post = (url, body) => request(app).post(url).send(body);
const patch = (url, body) => request(app).patch(url).send(body);
const get = (url) => request(app).get(url);
const del = (url) => request(app).delete(url);
const raw = (method, url, text) => request(app)[method](url)
  .set('Content-Type', 'application/json')
  .send(text);

function expectError(res, status, message) {
  expect(res.status).toBe(status);
  expect(res.body).toEqual({ error: message });
  expect(res.headers['content-type']).toMatch(/application\/json/);
}

function setNow(iso) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(iso));
}

async function todoWithSubtasks(...subtaskTitles) {
  const { body } = await post('/todos', { title: 'Parent' });
  for (const title of subtaskTitles) await post(`/todos/${body.id}/subtasks`, { title });
  return body.id;
}

describe('AC1 - All category, todo and subtask endpoints work as described', () => {
  describe('categories', () => {
    it('POST /categories returns 201 and the category with a string id', async () => {
      const res = await post('/categories', { name: 'Work' });
      expect(res.status).toBe(201);
      expect(res.body).toEqual({ id: '1', name: 'Work' });
      expect(Object.keys(res.body)).toEqual(['id', 'name']);
    });

    it('POST /categories trims the name', async () => {
      const res = await post('/categories', { name: '  Home  ' });
      expect(res.status).toBe(201);
      expect(res.body.name).toBe('Home');
    });

    it('GET /categories returns 200 and {"data": []} when empty', async () => {
      const res = await get('/categories');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ data: [] });
    });

    it('GET /categories lists categories in creation order', async () => {
      await post('/categories', { name: 'Work' });
      await post('/categories', { name: 'Home' });
      const res = await get('/categories');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ data: [{ id: '1', name: 'Work' }, { id: '2', name: 'Home' }] });
    });

    it('DELETE /categories/{id} returns 204 with no body and removes it', async () => {
      await post('/categories', { name: 'Work' });
      const res = await del('/categories/1');
      expect(res.status).toBe(204);
      expect(res.text).toBe('');
      expect((await get('/categories')).body).toEqual({ data: [] });
    });

    it('a category name can be reused after the category is deleted', async () => {
      await post('/categories', { name: 'Work' });
      await del('/categories/1');
      const res = await post('/categories', { name: 'work' });
      expect(res.status).toBe(201);
      expect(res.body).toEqual({ id: '2', name: 'work' });
    });
  });

  describe('todos', () => {
    it('POST /todos matches the ticket example shape and key order', async () => {
      const res = await post('/todos', { title: 'Prepare demo', priority: 'HIGH', dueDate: '2026-12-31' });
      expect(res.status).toBe(201);
      expect(Object.keys(res.body)).toEqual(TODO_KEYS);
      expect(res.body).toEqual({
        id: '1',
        title: 'Prepare demo',
        description: null,
        status: 'TODO',
        priority: 'HIGH',
        dueDate: '2026-12-31',
        categoryId: null,
        subtasks: [],
        createdAt: expect.stringMatching(TIMESTAMP),
        updatedAt: expect.stringMatching(TIMESTAMP),
      });
      expect(res.body.createdAt).toBe(res.body.updatedAt);
    });

    it('createdAt is the current UTC time without milliseconds', async () => {
      setNow('2026-12-26T05:00:00.789Z');
      const res = await post('/todos', { title: 'A' });
      expect(res.body.createdAt).toBe('2026-12-26T05:00:00Z');
      expect(res.body.updatedAt).toBe('2026-12-26T05:00:00Z');
    });

    it('POST /todos stores every field sent', async () => {
      await post('/categories', { name: 'Work' });
      const res = await post('/todos', {
        title: 'Write report',
        description: 'Q4',
        status: 'IN_PROGRESS',
        priority: 'LOW',
        dueDate: '2027-01-15',
        categoryId: '1',
      });
      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        title: 'Write report',
        description: 'Q4',
        status: 'IN_PROGRESS',
        priority: 'LOW',
        dueDate: '2027-01-15',
        categoryId: '1',
        subtasks: [],
      });
    });

    it('POST /todos accepts categoryId as a number and returns it as a string', async () => {
      await post('/categories', { name: 'Work' });
      const res = await post('/todos', { title: 'A', categoryId: 1 });
      expect(res.status).toBe(201);
      expect(res.body.categoryId).toBe('1');
    });

    it('POST /todos ignores id, subtasks, timestamps and unknown fields', async () => {
      const res = await post('/todos', {
        title: 'A',
        id: '99',
        subtasks: [{ title: 'x' }],
        createdAt: '2000-01-01T00:00:00Z',
        updatedAt: '2000-01-01T00:00:00Z',
        color: 'red',
      });
      expect(res.status).toBe(201);
      expect(res.body.id).toBe('1');
      expect(res.body.subtasks).toEqual([]);
      expect(res.body.createdAt).not.toBe('2000-01-01T00:00:00Z');
      expect(res.body.updatedAt).not.toBe('2000-01-01T00:00:00Z');
      expect(res.body).not.toHaveProperty('color');
      expect(Object.keys(res.body)).toEqual(TODO_KEYS);
    });

    it('POST /todos trims the title and keeps a 100 character title', async () => {
      expect((await post('/todos', { title: '  Call Bob  ' })).body.title).toBe('Call Bob');
      const res = await post('/todos', { title: 'x'.repeat(100) });
      expect(res.status).toBe(201);
      expect(res.body.title).toBe('x'.repeat(100));
    });

    it('POST /todos accepts a real leap day and a past date', async () => {
      expect((await post('/todos', { title: 'A', dueDate: '2028-02-29' })).body.dueDate).toBe('2028-02-29');
      expect((await post('/todos', { title: 'B', dueDate: '2000-01-01' })).status).toBe(201);
    });

    it('GET /todos returns {"data": [], "total": 0} when empty', async () => {
      const res = await get('/todos');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ data: [], total: 0 });
    });

    it('GET /todos returns full todos in creation order with total', async () => {
      await post('/todos', { title: 'First' });
      await post('/todos', { title: 'Second' });
      await post('/todos', { title: 'Third' });
      await patch('/todos/1', { title: 'First edited' });
      await post('/todos/2/subtasks', { title: 'Sub' });
      const res = await get('/todos');
      expect(res.status).toBe(200);
      expect(Object.keys(res.body)).toEqual(['data', 'total']);
      expect(res.body.total).toBe(3);
      expect(res.body.data.map((t) => t.title)).toEqual(['First edited', 'Second', 'Third']);
      expect(res.body.data.map((t) => t.id)).toEqual(['1', '2', '3']);
      for (const todo of res.body.data) expect(Object.keys(todo)).toEqual(TODO_KEYS);
      expect(res.body.data[1].subtasks).toEqual([{ id: '1', title: 'Sub', done: false }]);
    });

    it('GET /todos/{id} returns 200 and the todo with its subtasks', async () => {
      const id = await todoWithSubtasks('One', 'Two');
      const res = await get(`/todos/${id}`);
      expect(res.status).toBe(200);
      expect(Object.keys(res.body)).toEqual(TODO_KEYS);
      expect(res.body.subtasks).toEqual([
        { id: '1', title: 'One', done: false },
        { id: '2', title: 'Two', done: false },
      ]);
    });

    it('PATCH /todos/{id} returns 200 and the updated todo', async () => {
      await post('/todos', { title: 'A' });
      const res = await patch('/todos/1', { status: 'IN_PROGRESS' });
      expect(res.status).toBe(200);
      expect(Object.keys(res.body)).toEqual(TODO_KEYS);
      expect(res.body.status).toBe('IN_PROGRESS');
      expect((await get('/todos/1')).body.status).toBe('IN_PROGRESS');
    });

    it('DELETE /todos/{id} returns 204 with no body and removes the todo', async () => {
      await post('/todos', { title: 'A' });
      await post('/todos', { title: 'B' });
      const res = await del('/todos/1');
      expect(res.status).toBe(204);
      expect(res.text).toBe('');
      expectError(await get('/todos/1'), 404, messages.todoNotFound);
      expect((await get('/todos')).body.total).toBe(1);
    });

    it('DELETE /todos/{id} also deletes its subtasks', async () => {
      const id = await todoWithSubtasks('One', 'Two');
      const other = await todoWithSubtasks('Keep');
      expect((await del(`/todos/${id}`)).status).toBe(204);
      const { n } = db.prepare('SELECT COUNT(*) AS n FROM subtasks WHERE todo_id = ?').get(id);
      expect(n).toBe(0);
      expect((await get(`/todos/${other}`)).body.subtasks).toEqual([{ id: '3', title: 'Keep', done: false }]);
    });

    it('ids are strings and never reused after a delete', async () => {
      await post('/todos', { title: 'A' });
      await post('/todos', { title: 'B' });
      await del('/todos/2');
      const res = await post('/todos', { title: 'C' });
      expect(res.body.id).toBe('3');
    });
  });

  describe('subtasks', () => {
    it('POST /todos/{id}/subtasks returns 201 and the whole todo', async () => {
      await post('/todos', { title: 'A' });
      const res = await post('/todos/1/subtasks', { title: 'Draft slides' });
      expect(res.status).toBe(201);
      expect(Object.keys(res.body)).toEqual(TODO_KEYS);
      expect(res.body.id).toBe('1');
      expect(res.body.subtasks).toEqual([{ id: '1', title: 'Draft slides', done: false }]);
      expect(Object.keys(res.body.subtasks[0])).toEqual(['id', 'title', 'done']);
    });

    it('subtasks keep creation order and the title is trimmed', async () => {
      await post('/todos', { title: 'A' });
      await post('/todos/1/subtasks', { title: 'First' });
      const res = await post('/todos/1/subtasks', { title: '  Second  ' });
      expect(res.body.subtasks.map((s) => s.title)).toEqual(['First', 'Second']);
    });

    it('PATCH /todos/{id}/subtasks/{subtaskId} marks done and returns 200 and the todo', async () => {
      await todoWithSubtasks('One');
      const res = await patch('/todos/1/subtasks/1', { done: true });
      expect(res.status).toBe(200);
      expect(Object.keys(res.body)).toEqual(TODO_KEYS);
      expect(res.body.subtasks).toEqual([{ id: '1', title: 'One', done: true }]);
    });

    it('PATCH subtask renames it', async () => {
      await todoWithSubtasks('One');
      const res = await patch('/todos/1/subtasks/1', { title: 'New name' });
      expect(res.status).toBe(200);
      expect(res.body.subtasks).toEqual([{ id: '1', title: 'New name', done: false }]);
    });

    it('PATCH subtask can set done back to false on a todo that is not DONE', async () => {
      await todoWithSubtasks('One');
      await patch('/todos/1/subtasks/1', { done: true });
      const res = await patch('/todos/1/subtasks/1', { done: false });
      expect(res.status).toBe(200);
      expect(res.body.subtasks[0].done).toBe(false);
    });

    it('DELETE /todos/{id}/subtasks/{subtaskId} returns 204 and removes it', async () => {
      await todoWithSubtasks('One', 'Two');
      const res = await del('/todos/1/subtasks/1');
      expect(res.status).toBe(204);
      expect(res.text).toBe('');
      expect((await get('/todos/1')).body.subtasks).toEqual([{ id: '2', title: 'Two', done: false }]);
    });
  });
});

describe('AC2 - Default values are set when fields are not sent', () => {
  it('a todo with only a title gets every default', async () => {
    const res = await post('/todos', { title: 'Buy milk' });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({
      id: '1',
      title: 'Buy milk',
      description: null,
      status: 'TODO',
      priority: 'MEDIUM',
      dueDate: null,
      categoryId: null,
      subtasks: [],
      createdAt: expect.stringMatching(TIMESTAMP),
      updatedAt: expect.stringMatching(TIMESTAMP),
    });
  });

  it('optional fields sent as null are stored as null', async () => {
    const res = await post('/todos', { title: 'Buy milk', description: null, dueDate: null, categoryId: null });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ description: null, dueDate: null, categoryId: null, status: 'TODO', priority: 'MEDIUM' });
  });

  it('defaults are kept when stored and read back', async () => {
    await post('/todos', { title: 'Buy milk' });
    expect((await get('/todos/1')).body).toMatchObject({
      description: null, status: 'TODO', priority: 'MEDIUM', dueDate: null, categoryId: null, subtasks: [],
    });
  });

  it('a new subtask has done false, even when done is sent', async () => {
    await post('/todos', { title: 'A' });
    expect((await post('/todos/1/subtasks', { title: 'X' })).body.subtasks[0].done).toBe(false);
    const res = await post('/todos/1/subtasks', { title: 'Y', done: true });
    expect(res.status).toBe(201);
    expect(res.body.subtasks[1]).toEqual({ id: '2', title: 'Y', done: false });
  });

  it('id, createdAt and updatedAt are set by the app', async () => {
    const a = await post('/todos', { title: 'A' });
    const b = await post('/todos', { title: 'B' });
    expect(a.body.id).toBe('1');
    expect(b.body.id).toBe('2');
    expect(a.body.createdAt).toMatch(TIMESTAMP);
  });
});

describe('AC3 - PATCH changes only the fields sent and updates updatedAt', () => {
  it('only the sent field changes', async () => {
    await post('/categories', { name: 'Work' });
    const created = (await post('/todos', {
      title: 'A', description: 'D', status: 'IN_PROGRESS', priority: 'HIGH', dueDate: '2026-12-31', categoryId: '1',
    })).body;
    const res = await patch('/todos/1', { title: 'B' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ...created, title: 'B', updatedAt: res.body.updatedAt });
  });

  it('each field can be patched on its own without touching the others', async () => {
    await post('/categories', { name: 'Work' });
    const base = (await post('/todos', { title: 'A' })).body;
    const changes = [
      { description: 'New' },
      { status: 'IN_PROGRESS' },
      { priority: 'LOW' },
      { dueDate: '2027-03-01' },
      { categoryId: '1' },
    ];
    let expected = base;
    for (const change of changes) {
      const res = await patch('/todos/1', change);
      expect(res.status).toBe(200);
      expected = { ...expected, ...change, updatedAt: res.body.updatedAt };
      expect(res.body).toEqual(expected);
    }
  });

  it('updatedAt moves forward and createdAt stays', async () => {
    setNow('2026-12-26T05:00:00Z');
    await post('/todos', { title: 'A' });
    setNow('2026-12-26T06:30:15Z');
    const res = await patch('/todos/1', { priority: 'LOW' });
    expect(res.body.createdAt).toBe('2026-12-26T05:00:00Z');
    expect(res.body.updatedAt).toBe('2026-12-26T06:30:15Z');
    expect((await get('/todos/1')).body.updatedAt).toBe('2026-12-26T06:30:15Z');
  });

  it('an empty PATCH body changes nothing but updatedAt', async () => {
    setNow('2026-12-26T05:00:00Z');
    const created = (await post('/todos', { title: 'A', priority: 'HIGH' })).body;
    setNow('2026-12-26T05:00:10Z');
    const res = await patch('/todos/1', {});
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ...created, updatedAt: '2026-12-26T05:00:10Z' });
  });

  it('null clears description, dueDate and categoryId', async () => {
    await post('/categories', { name: 'Work' });
    await post('/todos', { title: 'A', description: 'D', dueDate: '2026-12-31', categoryId: '1', priority: 'HIGH' });
    const res = await patch('/todos/1', { description: null, dueDate: null, categoryId: null });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: 'A', priority: 'HIGH', description: null, dueDate: null, categoryId: null });
  });

  it('null on one optional field leaves the other optional fields', async () => {
    await post('/categories', { name: 'Work' });
    await post('/todos', { title: 'A', description: 'D', dueDate: '2026-12-31', categoryId: '1' });
    const res = await patch('/todos/1', { dueDate: null });
    expect(res.body).toMatchObject({ description: 'D', dueDate: null, categoryId: '1' });
  });

  it('PATCH ignores read-only and unknown fields', async () => {
    const created = (await post('/todos', { title: 'A' })).body;
    const res = await patch('/todos/1', {
      id: '9', createdAt: '2000-01-01T00:00:00Z', subtasks: [{ title: 'x' }], color: 'red',
    });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ...created, updatedAt: res.body.updatedAt });
  });

  it('PATCH title is trimmed', async () => {
    await post('/todos', { title: 'A' });
    expect((await patch('/todos/1', { title: '  B  ' })).body.title).toBe('B');
  });

  it('PATCH subtask changes only done and refreshes the todo updatedAt', async () => {
    setNow('2026-12-26T05:00:00Z');
    await todoWithSubtasks('One');
    setNow('2026-12-26T05:01:00Z');
    const res = await patch('/todos/1/subtasks/1', { done: true });
    expect(res.body.subtasks).toEqual([{ id: '1', title: 'One', done: true }]);
    expect(res.body.createdAt).toBe('2026-12-26T05:00:00Z');
    expect(res.body.updatedAt).toBe('2026-12-26T05:01:00Z');
  });

  it('PATCH subtask changes only title and ignores other fields', async () => {
    await todoWithSubtasks('One');
    await patch('/todos/1/subtasks/1', { done: true });
    const res = await patch('/todos/1/subtasks/1', { title: 'Renamed', id: '50', color: 'red' });
    expect(res.body.subtasks).toEqual([{ id: '1', title: 'Renamed', done: true }]);
  });

  it('adding and deleting a subtask refreshes the todo updatedAt', async () => {
    setNow('2026-12-26T05:00:00Z');
    await post('/todos', { title: 'A' });
    setNow('2026-12-26T05:02:00Z');
    expect((await post('/todos/1/subtasks', { title: 'S' })).body.updatedAt).toBe('2026-12-26T05:02:00Z');
    setNow('2026-12-26T05:03:00Z');
    await del('/todos/1/subtasks/1');
    const todo = (await get('/todos/1')).body;
    expect(todo.updatedAt).toBe('2026-12-26T05:03:00Z');
    expect(todo.createdAt).toBe('2026-12-26T05:00:00Z');
  });
});

describe('AC4 - All three business rules are enforced', () => {
  describe('a todo cannot be set to DONE while any subtask is not done', () => {
    it('an open subtask blocks DONE with 409 and the todo stays unchanged', async () => {
      await todoWithSubtasks('One', 'Two');
      await patch('/todos/1/subtasks/1', { done: true });
      const before = (await get('/todos/1')).body;
      expectError(await patch('/todos/1', { status: 'DONE' }), 409, messages.completeSubtasksFirst);
      expect((await get('/todos/1')).body).toEqual(before);
    });

    it('the rejected PATCH does not apply other fields sent with it', async () => {
      await todoWithSubtasks('One');
      expectError(await patch('/todos/1', { status: 'DONE', title: 'Changed' }), 409, messages.completeSubtasksFirst);
      expect((await get('/todos/1')).body.title).toBe('Parent');
    });

    it('DONE is allowed when every subtask is done', async () => {
      await todoWithSubtasks('One', 'Two');
      await patch('/todos/1/subtasks/1', { done: true });
      await patch('/todos/1/subtasks/2', { done: true });
      const res = await patch('/todos/1', { status: 'DONE' });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('DONE');
    });

    it('DONE is allowed when the todo has no subtasks', async () => {
      await post('/todos', { title: 'A' });
      const res = await patch('/todos/1', { status: 'DONE' });
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('DONE');
    });

    it('DONE is allowed after the open subtask is deleted', async () => {
      await todoWithSubtasks('One');
      await del('/todos/1/subtasks/1');
      expect((await patch('/todos/1', { status: 'DONE' })).status).toBe(200);
    });
  });

  describe('a DONE todo cannot get a new subtask or have a subtask reopened', () => {
    async function doneTodoWithSubtask() {
      await todoWithSubtasks('One');
      await patch('/todos/1/subtasks/1', { done: true });
      await patch('/todos/1', { status: 'DONE' });
    }

    it('a new subtask on a DONE todo is refused with 409 and nothing changes', async () => {
      await post('/todos', { title: 'A', status: 'DONE' });
      const before = (await get('/todos/1')).body;
      expectError(await post('/todos/1/subtasks', { title: 'Late item' }), 409, messages.todoAlreadyDone);
      expect((await get('/todos/1')).body).toEqual(before);
    });

    it('reopening a subtask on a DONE todo is refused with 409 and it stays done', async () => {
      await doneTodoWithSubtask();
      const before = (await get('/todos/1')).body;
      expectError(await patch('/todos/1/subtasks/1', { done: false }), 409, messages.todoAlreadyDone);
      expect((await get('/todos/1')).body).toEqual(before);
    });

    it('reopening with a rename in the same request changes nothing', async () => {
      await doneTodoWithSubtask();
      expectError(await patch('/todos/1/subtasks/1', { done: false, title: 'X' }), 409, messages.todoAlreadyDone);
      expect((await get('/todos/1')).body.subtasks).toEqual([{ id: '1', title: 'One', done: true }]);
    });

    it('renaming or deleting a subtask of a DONE todo is still allowed', async () => {
      await doneTodoWithSubtask();
      const renamed = await patch('/todos/1/subtasks/1', { title: 'Renamed' });
      expect(renamed.status).toBe(200);
      expect(renamed.body.subtasks[0]).toEqual({ id: '1', title: 'Renamed', done: true });
      expect((await del('/todos/1/subtasks/1')).status).toBe(204);
    });

    it('new subtasks are allowed again after the todo leaves DONE', async () => {
      await doneTodoWithSubtask();
      await patch('/todos/1', { status: 'IN_PROGRESS' });
      expect((await post('/todos/1/subtasks', { title: 'Late item' })).status).toBe(201);
      expect((await patch('/todos/1/subtasks/1', { done: false })).status).toBe(200);
    });
  });

  describe('a category used by any todo cannot be deleted', () => {
    it('deleting a category in use is refused with 409 and it remains', async () => {
      await post('/categories', { name: 'Work' });
      await post('/todos', { title: 'A', categoryId: '1' });
      expectError(await del('/categories/1'), 409, messages.categoryInUse);
      expect((await get('/categories')).body).toEqual({ data: [{ id: '1', name: 'Work' }] });
    });

    it('a category assigned by PATCH is also protected', async () => {
      await post('/categories', { name: 'Work' });
      await post('/todos', { title: 'A' });
      await patch('/todos/1', { categoryId: 1 });
      expectError(await del('/categories/1'), 409, messages.categoryInUse);
    });

    it('a category used by a DONE todo is protected', async () => {
      await post('/categories', { name: 'Work' });
      await post('/todos', { title: 'A', categoryId: '1', status: 'DONE' });
      expectError(await del('/categories/1'), 409, messages.categoryInUse);
    });

    it('the category can be deleted once no todo uses it', async () => {
      await post('/categories', { name: 'Work' });
      await post('/todos', { title: 'A', categoryId: '1' });
      await post('/todos', { title: 'B', categoryId: '1' });
      await patch('/todos/1', { categoryId: null });
      expectError(await del('/categories/1'), 409, messages.categoryInUse);
      await del('/todos/2');
      expect((await del('/categories/1')).status).toBe(204);
    });
  });
});

describe('AC5 - Every error returns the listed status code and exact message', () => {
  it('the messages object matches the ticket strings verbatim', () => {
    expect(messages).toMatchObject({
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
    });
  });

  describe('400 Title is required', () => {
    it.each([
      ['missing', {}],
      ['null', { title: null }],
      ['empty', { title: '' }],
      ['only spaces', { title: '   ' }],
      ['tabs and newlines', { title: '\t\n ' }],
      ['a number', { title: 5 }],
      ['a boolean', { title: true }],
      ['an array', { title: ['A'] }],
      ['an object', { title: { text: 'A' } }],
    ])('POST /todos with title %s', async (_label, body) => {
      expectError(await post('/todos', body), 400, messages.titleRequired);
    });

    it('POST /todos with no body at all', async () => {
      expectError(await request(app).post('/todos'), 400, messages.titleRequired);
    });

    it.each([null, '', '   ', 7])('PATCH /todos/{id} with title %j', async (title) => {
      await post('/todos', { title: 'A' });
      expectError(await patch('/todos/1', { title }), 400, messages.titleRequired);
      expect((await get('/todos/1')).body.title).toBe('A');
    });

    it.each([{}, { title: null }, { title: '  ' }, { title: 1 }])('POST subtask with %j', async (body) => {
      await post('/todos', { title: 'A' });
      expectError(await post('/todos/1/subtasks', body), 400, messages.titleRequired);
    });

    it.each([null, '', '  '])('PATCH subtask with title %j', async (title) => {
      await todoWithSubtasks('One');
      expectError(await patch('/todos/1/subtasks/1', { title }), 400, messages.titleRequired);
    });
  });

  describe('400 Title must be 100 characters or less', () => {
    const long = 'x'.repeat(101);

    it('POST /todos with 101 characters', async () => {
      expectError(await post('/todos', { title: long }), 400, messages.titleTooLong);
    });

    it('100 characters plus surrounding spaces is accepted (length is after trimming)', async () => {
      expect((await post('/todos', { title: `  ${'x'.repeat(100)}  ` })).status).toBe(201);
    });

    it('PATCH /todos/{id} with 101 characters', async () => {
      await post('/todos', { title: 'A' });
      expectError(await patch('/todos/1', { title: long }), 400, messages.titleTooLong);
    });

    it('POST and PATCH subtask with 101 characters; 100 is accepted', async () => {
      await todoWithSubtasks('One');
      expectError(await post('/todos/1/subtasks', { title: long }), 400, messages.titleTooLong);
      expectError(await patch('/todos/1/subtasks/1', { title: long }), 400, messages.titleTooLong);
      expect((await post('/todos/1/subtasks', { title: 'y'.repeat(100) })).status).toBe(201);
      expect((await patch('/todos/1/subtasks/1', { title: 'z'.repeat(100) })).status).toBe(200);
    });
  });

  describe('400 Invalid status', () => {
    it.each(['BLOCKED', 'done', 'Todo', '', null, 1, 'IN PROGRESS'])('POST /todos with status %j', async (status) => {
      expectError(await post('/todos', { title: 'A', status }), 400, messages.invalidStatus);
    });

    it.each(['TODO', 'IN_PROGRESS', 'DONE'])('accepts status %s', async (status) => {
      expect((await post('/todos', { title: 'A', status })).body.status).toBe(status);
    });

    it('PATCH /todos/{id} with an unknown or null status', async () => {
      await post('/todos', { title: 'A' });
      expectError(await patch('/todos/1', { status: 'X' }), 400, messages.invalidStatus);
      expectError(await patch('/todos/1', { status: null }), 400, messages.invalidStatus);
    });
  });

  describe('400 Invalid priority', () => {
    it.each(['URGENT', 'high', '', null, 2])('POST /todos with priority %j', async (priority) => {
      expectError(await post('/todos', { title: 'A', priority }), 400, messages.invalidPriority);
    });

    it.each(['LOW', 'MEDIUM', 'HIGH'])('accepts priority %s', async (priority) => {
      expect((await post('/todos', { title: 'A', priority })).body.priority).toBe(priority);
    });

    it('PATCH /todos/{id} with priority null', async () => {
      await post('/todos', { title: 'A' });
      expectError(await patch('/todos/1', { priority: null }), 400, messages.invalidPriority);
    });
  });

  describe('400 Invalid due date', () => {
    it.each([
      '31-12-2026', '2026/12/31', '2026-02-30', '2027-02-29', '2026-13-01', '2026-00-10',
      '2026-12-32', '2026-1-5', '2026-12-31T10:00:00Z', '', ' 2026-12-31', 'tomorrow', 20261231, true,
    ])('POST /todos with dueDate %j', async (dueDate) => {
      expectError(await post('/todos', { title: 'A', dueDate }), 400, messages.invalidDueDate);
    });

    it('PATCH /todos/{id} with an invalid dueDate', async () => {
      await post('/todos', { title: 'A', dueDate: '2026-12-31' });
      expectError(await patch('/todos/1', { dueDate: '2026-02-30' }), 400, messages.invalidDueDate);
      expect((await get('/todos/1')).body.dueDate).toBe('2026-12-31');
    });
  });

  describe('400 Category does not exist', () => {
    it.each(['999', 999, 'abc', 0, -1, 1.5, true, {}])('POST /todos with categoryId %j', async (categoryId) => {
      expectError(await post('/todos', { title: 'A', categoryId }), 400, messages.categoryDoesNotExist);
    });

    it('PATCH /todos/{id} with an unknown categoryId', async () => {
      await post('/todos', { title: 'A' });
      expectError(await patch('/todos/1', { categoryId: 999 }), 400, messages.categoryDoesNotExist);
    });

    it('a categoryId of a deleted category does not exist', async () => {
      await post('/categories', { name: 'Work' });
      await del('/categories/1');
      expectError(await post('/todos', { title: 'A', categoryId: '1' }), 400, messages.categoryDoesNotExist);
    });
  });

  describe('400 Category name is required', () => {
    it.each([
      ['missing', {}],
      ['null', { name: null }],
      ['empty', { name: '' }],
      ['only spaces', { name: '   ' }],
      ['a number', { name: 3 }],
      ['an array', { name: ['Work'] }],
    ])('POST /categories with name %s', async (_label, body) => {
      expectError(await post('/categories', body), 400, messages.categoryNameRequired);
    });

    it('POST /categories with no body', async () => {
      expectError(await request(app).post('/categories'), 400, messages.categoryNameRequired);
    });
  });

  describe('400 Invalid request body', () => {
    it.each([
      ['post', '/todos'],
      ['post', '/categories'],
      ['patch', '/todos/1'],
      ['post', '/todos/1/subtasks'],
      ['patch', '/todos/1/subtasks/1'],
    ])('%s %s with malformed JSON', async (method, url) => {
      await todoWithSubtasks('One');
      expectError(await raw(method, url, '{"title": '), 400, messages.invalidRequestBody);
    });

    it.each(['[]', '"text"', '42', 'null', 'true'])('POST /todos with non-object JSON %s', async (text) => {
      expectError(await raw('post', '/todos', text), 400, messages.invalidRequestBody);
    });

    it('POST /categories with an array body', async () => {
      expectError(await raw('post', '/categories', '[]'), 400, messages.invalidRequestBody);
    });

    it('malformed JSON on an unknown todo still returns Invalid request body (checked first)', async () => {
      expectError(await raw('patch', '/todos/999', '{bad'), 400, messages.invalidRequestBody);
    });

    it('description that is not a string or null', async () => {
      expectError(await post('/todos', { title: 'A', description: 5 }), 400, messages.invalidRequestBody);
      await post('/todos', { title: 'A' });
      expectError(await patch('/todos/1', { description: ['x'] }), 400, messages.invalidRequestBody);
    });

    it.each(['yes', 1, null, 'true'])('PATCH subtask with done %j', async (done) => {
      await todoWithSubtasks('One');
      expectError(await patch('/todos/1/subtasks/1', { done }), 400, messages.invalidRequestBody);
    });
  });

  describe('404 Todo not found', () => {
    it.each([
      ['get', '/todos/999'],
      ['patch', '/todos/999'],
      ['delete', '/todos/999'],
      ['post', '/todos/999/subtasks'],
      ['patch', '/todos/999/subtasks/1'],
      ['delete', '/todos/999/subtasks/1'],
      ['get', '/todos/abc'],
    ])('%s %s', async (method, url) => {
      await todoWithSubtasks('One');
      expectError(await request(app)[method](url).send({ title: 'X', done: true }), 404, messages.todoNotFound);
    });

    it('a deleted todo is not found', async () => {
      await post('/todos', { title: 'A' });
      await del('/todos/1');
      expectError(await get('/todos/1'), 404, messages.todoNotFound);
      expectError(await del('/todos/1'), 404, messages.todoNotFound);
    });
  });

  describe('404 Subtask not found', () => {
    it.each([
      ['patch', '/todos/1/subtasks/999'],
      ['delete', '/todos/1/subtasks/999'],
      ['patch', '/todos/1/subtasks/abc'],
    ])('%s %s', async (method, url) => {
      await todoWithSubtasks('One');
      expectError(await request(app)[method](url).send({ done: true }), 404, messages.subtaskNotFound);
    });

    it('a subtask of another todo is not found', async () => {
      await todoWithSubtasks('One');
      await todoWithSubtasks('Two');
      expectError(await del('/todos/1/subtasks/2'), 404, messages.subtaskNotFound);
      expectError(await patch('/todos/1/subtasks/2', { done: true }), 404, messages.subtaskNotFound);
      expect((await get('/todos/2')).body.subtasks).toHaveLength(1);
    });

    it('a deleted subtask is not found', async () => {
      await todoWithSubtasks('One');
      await del('/todos/1/subtasks/1');
      expectError(await del('/todos/1/subtasks/1'), 404, messages.subtaskNotFound);
    });
  });

  describe('404 Category not found', () => {
    it.each(['/categories/999', '/categories/abc'])('DELETE %s', async (url) => {
      expectError(await del(url), 404, messages.categoryNotFound);
    });

    it('a deleted category is not found', async () => {
      await post('/categories', { name: 'Work' });
      await del('/categories/1');
      expectError(await del('/categories/1'), 404, messages.categoryNotFound);
    });
  });

  describe('409 Category already exists', () => {
    it.each(['Work', 'work', 'WORK', ' Work ', '  wOrK'])('POST /categories %j after "Work"', async (name) => {
      await post('/categories', { name: 'Work' });
      expectError(await post('/categories', { name }), 409, messages.categoryAlreadyExists);
      expect((await get('/categories')).body.data).toHaveLength(1);
    });
  });

  describe('409 business-rule errors', () => {
    it('409 Category is in use', async () => {
      await post('/categories', { name: 'Work' });
      await post('/todos', { title: 'A', categoryId: '1' });
      expectError(await del('/categories/1'), 409, messages.categoryInUse);
    });

    it('409 Complete all subtasks first', async () => {
      await todoWithSubtasks('One');
      expectError(await patch('/todos/1', { status: 'DONE' }), 409, messages.completeSubtasksFirst);
    });

    it('409 Todo is already done', async () => {
      await post('/todos', { title: 'A', status: 'DONE' });
      expectError(await post('/todos/1/subtasks', { title: 'X' }), 409, messages.todoAlreadyDone);
    });
  });

  describe('validation order', () => {
    it('title wins over status and priority', async () => {
      expectError(await post('/todos', { title: '', status: 'X', priority: 'Y' }), 400, messages.titleRequired);
    });

    it('status wins over priority, dueDate and categoryId', async () => {
      expectError(
        await post('/todos', { title: 'A', status: 'X', priority: 'Y', dueDate: 'bad', categoryId: '999' }),
        400,
        messages.invalidStatus,
      );
    });

    it('priority wins over dueDate and categoryId', async () => {
      expectError(
        await post('/todos', { title: 'A', priority: 'Y', dueDate: 'bad', categoryId: '999' }),
        400,
        messages.invalidPriority,
      );
    });

    it('dueDate wins over categoryId', async () => {
      expectError(await post('/todos', { title: 'A', dueDate: 'bad', categoryId: '999' }), 400, messages.invalidDueDate);
    });

    it('Todo not found wins over an invalid field on PATCH', async () => {
      expectError(await patch('/todos/999', { status: 'X' }), 404, messages.todoNotFound);
    });

    it('an invalid field wins over the DONE business rule', async () => {
      await todoWithSubtasks('One');
      expectError(await patch('/todos/1', { status: 'DONE', priority: 'Y' }), 400, messages.invalidPriority);
    });

    it('Todo not found wins over Subtask not found', async () => {
      expectError(await patch('/todos/999/subtasks/999', { done: true }), 404, messages.todoNotFound);
    });

    it('Subtask not found wins over an invalid title', async () => {
      await post('/todos', { title: 'A' });
      expectError(await patch('/todos/1/subtasks/999', { title: '' }), 404, messages.subtaskNotFound);
    });

    it('an invalid subtask title wins over Todo is already done', async () => {
      await post('/todos', { title: 'A', status: 'DONE' });
      expectError(await post('/todos/1/subtasks', { title: '' }), 400, messages.titleRequired);
    });

    it('an invalid done value wins over Todo is already done', async () => {
      await todoWithSubtasks('One');
      await patch('/todos/1/subtasks/1', { done: true });
      await patch('/todos/1', { status: 'DONE' });
      expectError(await patch('/todos/1/subtasks/1', { done: 'no' }), 400, messages.invalidRequestBody);
    });
  });

  it('unknown routes return 404 {"error": "Not found"}', async () => {
    expectError(await get('/nothing-here'), 404, messages.notFound);
  });
});

describe('AC6 - Data is still there after the app restarts', () => {
  let dir;
  afterEach(() => rmSync(dir, { recursive: true, force: true }));

  it('categories, todos and subtasks survive closing and reopening the database file', async () => {
    dir = mkdtempSync(join(tmpdir(), 'kan-6-'));
    const file = join(dir, 'todo.db');
    const first = makeApp(file);
    await request(first.app).post('/categories').send({ name: 'Work' });
    await request(first.app).post('/categories').send({ name: 'Home' });
    await request(first.app).delete('/categories/2');
    await request(first.app).post('/todos').send({
      title: 'Prepare demo', description: 'D', priority: 'HIGH', dueDate: '2026-12-31', categoryId: '1',
    });
    await request(first.app).post('/todos').send({ title: 'Gone' });
    await request(first.app).delete('/todos/2');
    await request(first.app).post('/todos/1/subtasks').send({ title: 'S1' });
    await request(first.app).post('/todos/1/subtasks').send({ title: 'S2' });
    await request(first.app).patch('/todos/1/subtasks/1').send({ done: true });
    const categories = (await request(first.app).get('/categories')).body;
    const todos = (await request(first.app).get('/todos')).body;
    first.db.close();

    const second = makeApp(file);
    expect((await request(second.app).get('/categories')).body).toEqual(categories);
    expect((await request(second.app).get('/todos')).body).toEqual(todos);
    expect(todos.data[0].subtasks).toEqual([
      { id: '1', title: 'S1', done: true },
      { id: '2', title: 'S2', done: false },
    ]);

    // Rules and id sequences still apply after the restart.
    expect((await request(second.app).delete('/categories/1')).status).toBe(409);
    expect((await request(second.app).post('/todos').send({ title: 'New' })).body.id).toBe('3');
    expect((await request(second.app).post('/categories').send({ name: 'x' })).body.id).toBe('3');
    second.db.close();
  });
});

describe('AC7 - One command installs and starts on port 8080, one command runs the tests, both in the README', () => {
  const readme = readFileSync(join(appRoot, 'README.md'), 'utf8');
  const pkg = JSON.parse(readFileSync(join(appRoot, 'package.json'), 'utf8'));

  it('the README shows the install-and-start command and port 8080', () => {
    expect(readme).toContain('npm install && npm start');
    expect(readme).toContain('8080');
  });

  it('the README shows the test command', () => {
    expect(readme).toContain('npm test');
  });

  it('package.json defines start and test scripts', () => {
    expect(pkg.scripts.start).toMatch(/src\/server\.js/);
    expect(pkg.scripts.test).toBe('vitest run');
  });

  it('the server defaults to port 8080', () => {
    const server = readFileSync(join(appRoot, 'src', 'server.js'), 'utf8');
    expect(server).toMatch(/process\.env\.PORT \?\? 8080/);
  });

  it('the runtime database folder is git-ignored', () => {
    expect(readFileSync(join(appRoot, '.gitignore'), 'utf8')).toMatch(/^data\/$/m);
  });
});

describe('AC8 - Automated tests cover AC1 to AC5 and all pass', () => {
  const source = readFileSync(fileURLToPath(import.meta.url), 'utf8');

  it.each(['AC1', 'AC2', 'AC3', 'AC4', 'AC5'])('this file has a describe block for %s', (ac) => {
    expect(source).toMatch(new RegExp(`describe\\('${ac} - `));
  });

  it('this file has no skipped or focused tests', () => {
    const banned = ['.skip(', '.only(', '.todo(', 'xit(', 'xdescribe('];
    for (const word of banned) {
      const hits = source.split(word).length - 1;
      // the list above is the only allowed mention of each word
      expect(hits, word).toBe(1);
    }
  });
});
