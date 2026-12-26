import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request from 'supertest';
import { afterEach, describe, expect, it } from 'vitest';
import { makeApp } from './helpers.js';

let dir;
afterEach(() => rmSync(dir, { recursive: true, force: true }));

describe('persistence', () => {
  it('keeps data after closing and reopening the database file', async () => {
    dir = mkdtempSync(join(tmpdir(), 'todo-api-'));
    const file = join(dir, 'todo.db');
    const first = makeApp(file);
    await request(first.app).post('/categories').send({ name: 'Work' });
    await request(first.app).post('/todos').send({ title: 'A', categoryId: '1' });
    await request(first.app).post('/todos/1/subtasks').send({ title: 'S' });
    const categories = (await request(first.app).get('/categories')).body;
    const todos = (await request(first.app).get('/todos')).body;
    expect(categories.data).toEqual([{ id: '1', name: 'Work' }]);
    expect(todos.total).toBe(1);
    expect(todos.data[0]).toMatchObject({ id: '1', title: 'A', categoryId: '1' });
    expect(todos.data[0].subtasks).toEqual([{ id: '1', title: 'S', done: false }]);
    first.db.close();

    const second = makeApp(file);
    expect((await request(second.app).get('/categories')).body).toEqual(categories);
    expect((await request(second.app).get('/todos')).body).toEqual(todos);
    second.db.close();
  });
});
