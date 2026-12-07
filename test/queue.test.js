import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

// Sin herramientas instaladas cada trabajo falla rápido: basta para probar el orden de la fila
const home = await fs.mkdtemp(path.join(os.tmpdir(), 'guionizer-queue-'));
process.env.GUIONIZER_HOME = home;
const { createServer, findPort } = await import('../src/server/index.js');
after(() => fs.rm(home, { recursive: true, force: true }));

test('varios links: se transcriben uno tras otro y se pueden quitar de la fila', async () => {
  const port = await findPort(4980);
  const srv = await createServer({ port });
  after(() => srv.app.close());
  const base = `http://127.0.0.1:${port}`;
  const token = (await (await fetch(base)).text()).match(/content="([0-9a-f]{48})"/)[1];
  const call = (method, url, body) =>
    fetch(base + url, {
      method,
      headers: { 'x-guionizer-token': token, ...(body && { 'content-type': 'application/json' }) },
      body: body && JSON.stringify(body),
    }).then((r) => r.json());

  const many = Array.from({ length: 21 }, (_, i) => `http://127.0.0.1:1/${i}`);
  assert.match((await call('POST', '/api/jobs', { urls: many })).error, /hasta 20/);
  assert.match((await call('POST', '/api/jobs', { urls: ['http://127.0.0.1:1/1', 'no es link'] })).error, /no parece un link/);

  assert.match((await call('POST', '/api/jobs?category=no-existe', { urls: ['http://127.0.0.1:1/z'] })).error, /Categoría inexistente/);
  assert.match((await call('POST', '/api/notify', { text: '' })).error, /Texto inválido/);

  const urls = ['http://127.0.0.1:1/a', 'http://127.0.0.1:1/b', 'http://127.0.0.1:1/b', 'http://127.0.0.1:1/c'];
  const res = await call('POST', '/api/jobs', { urls });
  assert.equal(res.ids.length, 3, 'los repetidos entran una vez');
  assert.equal(res.current, res.ids[0]);
  await call('DELETE', `/api/jobs/${res.ids[2]}`);

  let q;
  for (let i = 0; i < 50; i++) {
    q = await call('GET', '/api/queue');
    if (q.every((j) => j.state === 'error')) break;
    // Nunca dos a la vez
    assert.ok(q.filter((j) => j.state === 'running').length <= 1);
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.deepEqual(q.map((j) => j.label), ['http://127.0.0.1:1/a', 'http://127.0.0.1:1/b'], 'la que se quitó ya no está');
  assert.ok(q.every((j) => j.state === 'error'));
  assert.ok(q.every((j) => j.message), 'cada fallo dice por qué');

  // Vaciar la fila
  await call('POST', '/api/jobs', { urls: ['http://127.0.0.1:1/x', 'http://127.0.0.1:1/y'] });
  await call('DELETE', '/api/queue');
  await new Promise((r) => setTimeout(r, 300));
  assert.ok((await call('GET', '/api/queue')).every((j) => j.state !== 'waiting'));
});
