import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';

const home = await fs.mkdtemp(path.join(os.tmpdir(), 'guionizer-srv-'));
process.env.GUIONIZER_HOME = home;
const { createServer, findPort } = await import('../src/server/index.js');

let srv, port, base;
before(async () => {
  port = await findPort(4800);
  srv = await createServer({ port });
  base = `http://127.0.0.1:${port}`;
});
after(async () => {
  await srv.app.close();
  await fs.rm(home, { recursive: true, force: true });
});

// fetch no deja cambiar el encabezado Host, así que esta prueba usa http directo
function rawGet(p, headers) {
  return new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port, path: p, headers }, (res) => {
      res.resume();
      resolve(res.statusCode);
    }).on('error', reject);
  });
}

const auth = () => ({ 'x-guionizer-token': srv.token, 'content-type': 'application/json' });

test('la interfaz recibe el token y otro Host se rechaza', async () => {
  const html = await (await fetch(base + '/')).text();
  assert.match(html, new RegExp(srv.token));
  assert.equal(await rawGet('/', { host: `evil.example:${port}` }), 403);
});

test('la API exige token', async () => {
  assert.equal((await fetch(base + '/api/config')).status, 401);
  assert.equal((await fetch(base + '/api/config', { headers: { 'x-guionizer-token': 'x' } })).status, 401);
  assert.equal((await fetch(base + '/api/config', { headers: auth() })).status, 200);
});

test('otra página no puede mandar órdenes aunque tenga el token', async () => {
  const res = await fetch(base + '/api/transcripts/delete', {
    method: 'POST',
    headers: { ...auth(), origin: 'https://evil.example' },
    body: JSON.stringify({ all: true }),
  });
  assert.equal(res.status, 403);
});

test('ids con rutas se rechazan', async () => {
  const res = await fetch(base + '/api/transcripts/delete', { method: 'POST', headers: auth(), body: JSON.stringify({ ids: ['../config'] }) });
  assert.equal(res.status, 400);
});

test('desinstalar exige escribir ELIMINAR', async () => {
  const res = await fetch(base + '/api/uninstall', { method: 'POST', headers: auth(), body: JSON.stringify({ confirm: 'eliminar' }) });
  assert.equal(res.status, 400);
});

test('un link inválido da un error claro', async () => {
  const res = await fetch(base + '/api/jobs', { method: 'POST', headers: auth(), body: JSON.stringify({ url: 'hola' }) });
  assert.equal(res.status, 400);
  assert.match((await res.json()).error, /link/);
});

test('un tipo de archivo no permitido se rechaza', async () => {
  const res = await fetch(base + '/api/jobs', {
    method: 'POST',
    headers: { 'x-guionizer-token': srv.token, 'content-type': 'application/octet-stream', 'x-file-name': 'virus.exe' },
    body: Buffer.from('x'),
  });
  assert.equal(res.status, 400);
});
