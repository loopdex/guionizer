import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const tmp = await fs.mkdtemp(path.join(os.tmpdir(), 'guionizer-app-'));
process.env.GUIONIZER_HOME = path.join(tmp, 'home');
process.env.GUIONIZER_APPS_DIR = path.join(tmp, 'Applications');
const { ensureApp, findApps, removeApps } = await import('../src/launcher.js');
const { createServer, findPort } = await import('../src/server/index.js');

after(() => fs.rm(tmp, { recursive: true, force: true }));

test('crea la app, no la rehace si nada cambió y la borra', async () => {
  const made = await ensureApp('9.9.9');
  assert.equal(made.created, true);
  const app = made.path;
  const exe = path.join(app, 'Contents/MacOS/guionizer');
  assert.ok((await fs.stat(exe)).mode & 0o100, 'el lanzador es ejecutable');
  assert.match(await fs.readFile(exe, 'utf8'), /--app/);
  assert.match(await fs.readFile(path.join(app, 'Contents/Info.plist'), 'utf8'), /<string>9\.9\.9<\/string>/);
  await fs.access(path.join(app, 'Contents/Resources/Guionizer.icns'));

  assert.equal((await ensureApp('9.9.9')).created, false);
  assert.equal((await ensureApp('9.9.10')).created, false, 'una versión nueva actualiza la misma app');
  assert.match(await fs.readFile(path.join(app, 'Contents/Info.plist'), 'utf8'), /9\.9\.10/);

  await removeApps();
  assert.deepEqual(await findApps(), []);
});

test('se apaga solo sin pestañas, y no mientras hay una abierta', async () => {
  const port = await findPort(4900);
  let off = 0;
  const srv = await createServer({ port, idleMs: 500, onShutdown: () => off++ });
  const html = await (await fetch(`http://127.0.0.1:${port}/`)).text();
  const token = html.match(/content="([0-9a-f]{48})"/)[1];

  const tab = new AbortController();
  const res = await fetch(`http://127.0.0.1:${port}/api/presence?token=${token}`, { signal: tab.signal });
  assert.equal(res.status, 200);
  await new Promise((r) => setTimeout(r, 1200));
  assert.equal(off, 0, 'con una pestaña abierta sigue encendido');

  tab.abort();
  await new Promise((r) => setTimeout(r, 1500));
  assert.ok(off > 0, 'sin pestañas se apaga');
  await srv.app.close();
});
