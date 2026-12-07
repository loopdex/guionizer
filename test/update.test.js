import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';

// Un «npm» falso que dice que la última versión es la 9.9.9
const registry = http.createServer((req, res) => {
  if (req.url === '/guionizer/latest') return res.end(JSON.stringify({ version: '9.9.9' }));
  res.statusCode = 404;
  res.end();
});
await new Promise((r) => registry.listen(0, '127.0.0.1', r));
const home = await fs.mkdtemp(path.join(os.tmpdir(), 'guionizer-upd-'));
process.env.GUIONIZER_HOME = home;
process.env.GUIONIZER_REGISTRY = `http://127.0.0.1:${registry.address().port}`;
const { newer } = await import('../src/doctor/index.js');
const { createServer, findPort } = await import('../src/server/index.js');

after(async () => {
  registry.close();
  await fs.rm(home, { recursive: true, force: true });
});

test('compara versiones', () => {
  assert.equal(newer('0.2.0', '0.1.9'), true);
  assert.equal(newer('0.10.0', '0.9.0'), true);
  assert.equal(newer('0.1.0', '0.1.0'), false);
  assert.equal(newer('0.1.0', '1.0.0'), false);
});

test('avisa de la versión nueva y el botón pide instalarla', async () => {
  const port = await findPort(4950);
  let asked = null;
  const srv = await createServer({ port, onUpdate: (v) => (asked = v) });
  const base = `http://127.0.0.1:${port}`;
  const token = (await (await fetch(base)).text()).match(/content="([0-9a-f]{48})"/)[1];
  const h = { 'x-guionizer-token': token, 'content-type': 'application/json' };

  const u = await (await fetch(`${base}/api/update`, { headers: h })).json();
  assert.equal(u.latest, '9.9.9');
  assert.equal(u.available, true);

  const res = await fetch(`${base}/api/update`, { method: 'POST', headers: h, body: '{}' });
  assert.equal(res.status, 200);
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(asked, '9.9.9');
  await srv.app.close();
});
