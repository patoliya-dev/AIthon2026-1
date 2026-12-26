import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '../src/errors.js';
import { makeApp } from './helpers.js';

afterEach(() => vi.useRealTimers());

async function todoWithSubtask(app, { done = false, todoStatus } = {}) {
  await request(app).post('/todos').send({ title: 'T' });
  await request(app).post('/todos/1/subtasks').send({ title: 'S' });
  if (done) await request(app).patch('/todos/1/subtasks/1').send({ done: true });
  if (todoStatus) await request(app).patch('/todos/1').send({ status: todoStatus });
}

describe('subtasks - add', () => {
  it('adds subtasks in order, ignores done, and refreshes updatedAt', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-26T05:00:00Z'));
    const { app } = makeApp();
    await request(app).post('/todos').send({ title: 'T' });
    vi.setSystemTime(new Date('2026-12-26T05:01:00Z'));
    const first = await request(app).post('/todos/1/subtasks').send({ title: ' Draft slides ', done: true });
    expect(first.status).toBe(201);
    expect(first.body.subtasks).toEqual([{ id: '1', title: 'Draft slides', done: false }]);
    expect(first.body.updatedAt).toBe('2026-12-26T05:01:00Z');
    expect(first.body.createdAt).toBe('2026-12-26T05:00:00Z');
    const second = await request(app).post('/todos/1/subtasks').send({ title: 'Second' });
    expect(second.body.subtasks.map((s) => s.title)).toEqual(['Draft slides', 'Second']);
  });

  it.each([[{}, messages.titleRequired], [{ title: 'a'.repeat(101) }, messages.titleTooLong]])(
    'validates title %j',
    async (body, message) => {
      const { app } = makeApp();
      await request(app).post('/todos').send({ title: 'T' });
      const res = await request(app).post('/todos/1/subtasks').send(body);
      expect(res.status).toBe(400);
      expect(res.body).toEqual({ error: message });
    },
  );

  it.each(['999', 'abc'])('returns Todo not found for todo %s', async (id) => {
    const { app } = makeApp();
    const res = await request(app).post(`/todos/${id}/subtasks`).send({ title: 'X' });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: messages.todoNotFound });
  });

  it('refuses a new subtask on a DONE todo, after title validation', async () => {
    const { app } = makeApp();
    await request(app).post('/todos').send({ title: 'T', status: 'DONE' });
    const invalid = await request(app).post('/todos/1/subtasks').send({ title: '' });
    expect(invalid.status).toBe(400);
    expect(invalid.body).toEqual({ error: messages.titleRequired });
    const res = await request(app).post('/todos/1/subtasks').send({ title: 'Late item' });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: messages.todoAlreadyDone });
    expect((await request(app).get('/todos/1')).body.subtasks).toEqual([]);
  });

  it('allows a new subtask again after leaving DONE', async () => {
    const { app } = makeApp();
    await request(app).post('/todos').send({ title: 'T', status: 'DONE' });
    await request(app).patch('/todos/1').send({ status: 'IN_PROGRESS' });
    expect((await request(app).post('/todos/1/subtasks').send({ title: 'Late item' })).status).toBe(201);
  });
});

describe('subtasks - update', () => {
  it('marks done keeping the title, and renames keeping done', async () => {
    const { app } = makeApp();
    await todoWithSubtask(app);
    const done = await request(app).patch('/todos/1/subtasks/1').send({ done: true, other: 1 });
    expect(done.status).toBe(200);
    expect(done.body.subtasks).toEqual([{ id: '1', title: 'S', done: true }]);
    const renamed = await request(app).patch('/todos/1/subtasks/1').send({ title: 'New name' });
    expect(renamed.body.subtasks).toEqual([{ id: '1', title: 'New name', done: true }]);
  });

  it('refreshes the parent updatedAt', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-26T05:00:00Z'));
    const { app } = makeApp();
    await todoWithSubtask(app);
    vi.setSystemTime(new Date('2026-12-26T07:00:00Z'));
    const res = await request(app).patch('/todos/1/subtasks/1').send({ done: true });
    expect(res.body.updatedAt).toBe('2026-12-26T07:00:00Z');
  });

  it.each([
    [{ done: 'yes' }, messages.invalidRequestBody],
    [{ title: 'a'.repeat(101) }, messages.titleTooLong],
    [{ title: '', done: 'yes' }, messages.titleRequired],
  ])('validates %j', async (body, message) => {
    const { app } = makeApp();
    await todoWithSubtask(app);
    const res = await request(app).patch('/todos/1/subtasks/1').send(body);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: message });
  });

  it('rejects malformed JSON', async () => {
    const { app } = makeApp();
    await todoWithSubtask(app);
    const res = await request(app).patch('/todos/1/subtasks/1').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: messages.invalidRequestBody });
  });

  it('refuses to reopen a subtask on a DONE todo but allows a rename', async () => {
    const { app } = makeApp();
    await todoWithSubtask(app, { done: true, todoStatus: 'DONE' });
    const res = await request(app).patch('/todos/1/subtasks/1').send({ done: false, title: 'X' });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: messages.todoAlreadyDone });
    expect((await request(app).get('/todos/1')).body.subtasks).toEqual([{ id: '1', title: 'S', done: true }]);
    const renamed = await request(app).patch('/todos/1/subtasks/1').send({ title: 'Renamed' });
    expect(renamed.status).toBe(200);
    expect(renamed.body.subtasks[0].title).toBe('Renamed');
  });
});

describe('subtasks - unknown resources and delete', () => {
  it('returns Todo not found before Subtask not found', async () => {
    const { app } = makeApp();
    const res = await request(app).patch('/todos/999/subtasks/999').send({ done: true });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: messages.todoNotFound });
  });

  it.each(['999', 'abc'])('returns Subtask not found for %s', async (id) => {
    const { app } = makeApp();
    await todoWithSubtask(app);
    const res = await request(app).patch(`/todos/1/subtasks/${id}`).send({ done: true });
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: messages.subtaskNotFound });
  });

  it('returns Subtask not found for a subtask of another todo', async () => {
    const { app } = makeApp();
    await todoWithSubtask(app);
    await request(app).post('/todos').send({ title: 'Other' });
    const res = await request(app).delete('/todos/2/subtasks/1');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: messages.subtaskNotFound });
  });

  it('deletes a subtask, also on a DONE todo, and refreshes updatedAt', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-26T05:00:00Z'));
    const { app } = makeApp();
    await todoWithSubtask(app, { done: true, todoStatus: 'DONE' });
    vi.setSystemTime(new Date('2026-12-26T08:00:00Z'));
    const res = await request(app).delete('/todos/1/subtasks/1');
    expect(res.status).toBe(204);
    expect(res.text).toBe('');
    const todo = (await request(app).get('/todos/1')).body;
    expect(todo.subtasks).toEqual([]);
    expect(todo.updatedAt).toBe('2026-12-26T08:00:00Z');
  });
});
