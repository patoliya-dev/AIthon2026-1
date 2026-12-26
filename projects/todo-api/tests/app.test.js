import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { messages } from '../src/errors.js';
import { makeApp } from './helpers.js';

describe('app request handling', () => {
  it('rejects malformed JSON', async () => {
    const { app } = makeApp();
    const res = await request(app).post('/todos').set('Content-Type', 'application/json').send('{"title": ');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: messages.invalidRequestBody });
  });

  it.each(['[]', '"text"', '5', 'null'])('rejects non-object body %s', async (body) => {
    const { app } = makeApp();
    const res = await request(app).post('/categories').set('Content-Type', 'application/json').send(body);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: messages.invalidRequestBody });
  });

  it('treats a missing body as an empty object', async () => {
    const { app } = makeApp();
    const res = await request(app).post('/todos');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: messages.titleRequired });
  });

  it('returns 404 Not found for unknown routes', async () => {
    const { app } = makeApp();
    const res = await request(app).get('/nothing-here');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: messages.notFound });
  });

  it('returns 500 without leaking details on unexpected errors', async () => {
    const { app, db } = makeApp();
    db.close();
    const original = console.error;
    console.error = () => {};
    const res = await request(app).get('/todos');
    console.error = original;
    expect(res.status).toBe(500);
    expect(res.body).toEqual({ error: messages.internalError });
  });

  it('maps an unsupported charset to 400 without logging', async () => {
    const { app } = makeApp();
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(app).post('/todos').set('Content-Type', 'application/json; charset=latin1').send('{"title":"A"}');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: messages.invalidRequestBody });
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('maps an unsupported Content-Encoding to 400 without logging', async () => {
    const { app } = makeApp();
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(app).post('/todos').set('Content-Type', 'application/json').set('Content-Encoding', 'bogus').send('{"title":"A"}');
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: messages.invalidRequestBody });
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('maps a malformed path encoding to 404 Not found without logging', async () => {
    const { app } = makeApp();
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    const res = await request(app).get('/todos/%E0%A4%A');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: messages.notFound });
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
  });

  it('keeps 413 for bodies over 100kb', async () => {
    const { app } = makeApp();
    const res = await request(app).post('/todos').send({ title: 'A', description: 'x'.repeat(110 * 1024) });
    expect(res.status).toBe(413);
    expect(res.body).toEqual({ error: messages.invalidRequestBody });
  });
});
