// Servidor local: solo escucha en 127.0.0.1 y solo acepta órdenes de su propia interfaz.
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import net from 'node:net';
import { randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import { UI_DIST, TMP, DEFAULT_PORT } from '../paths.js';
import * as store from '../store/index.js';
import { Job, JobError, parseUrl } from '../pipeline/index.js';
import { runDoctor, checkUpdate } from '../doctor/index.js';
import { openFolder, storage, uninstallPlan, uninstall, chooseFolder, browsers, notifyMac } from '../system.js';

const MAX_UPLOAD = 2 * 1024 ** 3;
const MAX_LINKS = 20;
const UPLOAD_EXT = /\.(mp4|mov|m4v|webm|mkv|mp3|m4a|aac|wav|ogg|opus|flac)$/i;

export async function findPort(start = DEFAULT_PORT) {
  for (let p = start; p < start + 50; p++) {
    const free = await new Promise((resolve) => {
      const s = net.createServer().once('error', () => resolve(false)).once('listening', () => s.close(() => resolve(true)));
      s.listen(p, '127.0.0.1');
    });
    if (free) return p;
  }
  throw new Error('No hay un puerto libre entre 4747 y 4796');
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a ?? ''));
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/**
 * @param {{port: number, onUninstalled?: () => void, onShutdown?: () => void, onUpdate?: (version: string) => void, idleMs?: number}} opts
 * idleMs: se apaga solo tras ese tiempo sin pestañas abiertas ni transcripciones (modo app)
 */
export async function createServer({ port, onUninstalled, onShutdown, onUpdate, idleMs }) {
  const token = randomBytes(24).toString('hex');
  const hosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
  const origins = new Set([...hosts].map((h) => `http://${h}`));
  const app = Fastify({ logger: false });
  const jobs = new Map();
  let current = null;

  // 1) Host: bloquea el ataque de «DNS rebinding» (otra web que se hace pasar por localhost)
  // 2) Origin: ninguna otra página puede mandar órdenes
  // 3) Token: solo la interfaz servida por este proceso lo conoce
  app.addHook('onRequest', async (req, reply) => {
    if (!hosts.has(req.headers.host)) return reply.code(403).send({ error: 'Host no permitido' });
    if (!req.url.startsWith('/api/')) return;
    const origin = req.headers.origin;
    if (origin && !origins.has(origin)) return reply.code(403).send({ error: 'Origen no permitido' });
    const given = req.headers['x-guionizer-token'] ?? req.query?.token;
    if (!safeEqual(given, token)) return reply.code(401).send({ error: 'Token inválido' });
  });

  app.setErrorHandler((err, req, reply) => {
    if (err instanceof store.InputError || err instanceof JobError) return reply.code(400).send({ error: err.message, code: err.code });
    if (err.statusCode && err.statusCode < 500) return reply.code(err.statusCode).send({ error: err.message });
    console.error(err);
    reply.code(500).send({ error: 'Error interno' });
  });

  // Archivos subidos: llegan como bytes crudos, sin librerías de formularios
  app.addContentTypeParser('application/octet-stream', (req, payload, done) => done(null, payload));

  // ---------- Interfaz: el token se inyecta en el HTML al servirlo
  const indexHtml = async () => {
    // Solo pasa en desarrollo: el paquete publicado trae ui/dist (prepack lo compila)
    const html = await fsp.readFile(path.join(UI_DIST, 'index.html'), 'utf8').catch(() => {
      throw new Error('Falta la interfaz compilada. Corre: npm run build:ui');
    });
    return html.replace('%GUIONIZER_TOKEN%', token);
  };
  app.get('/', async (req, reply) => reply.type('text/html').header('cache-control', 'no-store').send(await indexHtml()));
  await app.register(fastifyStatic, { root: UI_DIST, index: false, wildcard: false, serve: true });
  app.setNotFoundHandler(async (req, reply) => {
    if (req.url.startsWith('/api/')) return reply.code(404).send({ error: 'No existe' });
    return reply.type('text/html').header('cache-control', 'no-store').send(await indexHtml());
  });

  // ---------- Trabajos: uno a la vez; los demás esperan en fila
  const queue = [];
  let batch = []; // los trabajos desde que la fila estuvo vacía, para mostrar «2 de 5»
  const runNext = () => {
    current = queue.shift() ?? null;
    if (!current) return;
    current.started = true;
    current.run();
  };
  const enqueue = (opts) => {
    const job = new Job(opts);
    jobs.set(job.id, job);
    job.on('end', () => {
      setTimeout(() => jobs.delete(job.id), 10 * 60 * 1000).unref();
      runNext();
    });
    if (!busy()) batch = [];
    batch.push(job);
    queue.push(job);
    if (!current || current.finished) runNext();
    return job.id;
  };
  const busy = () => Boolean((current && !current.finished) || queue.length);
  const dropQueue = () => {
    for (const job of queue.splice(0)) {
      batch = batch.filter((j) => j !== job);
      if (job.file) fsp.rm(job.file, { force: true }).catch(() => {});
    }
  };
  const status = (job) => {
    if (!job.started) return { state: 'waiting' };
    if (!job.finished) return { state: 'running' };
    const last = job.events.at(-1);
    if (last?.type === 'done') return { state: 'done', transcriptId: last.transcript.id, title: last.transcript.title };
    return last?.code === 'cancelled' ? { state: 'skipped' } : { state: 'error', message: last?.message };
  };

  app.post('/api/jobs', async (req) => {
    const lang = req.query.lang === 'en' ? 'en' : 'es';
    // Categoría elegida en la barra: el guion cae directo ahí
    const categoryId = req.query.category || null;
    if (categoryId && !(await store.listCategories()).some((c) => c.id === categoryId)) throw new store.InputError('Categoría inexistente');
    if (req.headers['content-type']?.startsWith('application/octet-stream')) {
      const name = path.basename(decodeURIComponent(String(req.headers['x-file-name'] || 'archivo')));
      if (!UPLOAD_EXT.test(name)) throw new JobError('Ese tipo de archivo no se puede transcribir. Usa MP4, MOV, MP3 o WAV.', 'bad_file');
      await fsp.mkdir(TMP, { recursive: true });
      const file = path.join(TMP, `${randomUUID()}${path.extname(name).toLowerCase()}`);
      let size = 0;
      req.body.on('data', (c) => {
        size += c.length;
        if (size > MAX_UPLOAD) req.body.destroy(new JobError('El archivo pesa más de 2 GB.', 'too_big'));
      });
      try {
        await pipeline(req.body, fs.createWriteStream(file));
      } catch (e) {
        await fsp.rm(file, { force: true });
        throw e instanceof JobError ? e : new JobError('No se pudo recibir el archivo.', 'upload_failed');
      }
      return { id: enqueue({ file, fileName: name, lang, categoryId }), current: current.id };
    }
    // Uno o varios links: se revisan todos antes de poner alguno en la fila
    const given = req.body?.urls ?? [req.body?.url];
    if (!Array.isArray(given) || !given.length) throw new JobError('Falta el link.', 'bad_url');
    if (given.length > MAX_LINKS) throw new JobError(`Puedes pegar hasta ${MAX_LINKS} links a la vez.`, 'too_many');
    const urls = [...new Set(given.map(parseUrl))];
    const ids = urls.map((url) => enqueue({ url, lang, categoryId }));
    return { id: ids[0], ids, current: current.id };
  });

  // La fila actual: qué terminó, qué corre y qué espera
  app.get('/api/queue', () => batch.map((j) => ({ id: j.id, label: j.url ?? j.fileName, ...status(j) })));
  // Vacía la fila y cancela lo que corre
  app.delete('/api/queue', () => {
    dropQueue();
    current?.cancel();
    return { ok: true };
  });

  // Progreso en vivo con Server-Sent Events (EventSource no manda encabezados: el token va en la URL)
  app.get('/api/jobs/:id/events', (req, reply) => {
    const job = jobs.get(req.params.id);
    if (!job) return reply.code(404).send({ error: 'No existe' });
    reply.hijack();
    const res = reply.raw;
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
    const send = (ev) => res.write(`data: ${JSON.stringify(ev)}\n\n`);
    job.events.forEach(send);
    if (job.finished) return res.end();
    const onEvent = (ev) => send(ev);
    const onEnd = () => res.end();
    job.on('event', onEvent);
    job.once('end', onEnd);
    req.raw.on('close', () => {
      job.off('event', onEvent);
      job.off('end', onEnd);
    });
  });

  app.get('/api/jobs/current', () => ({ id: current && !current.finished ? current.id : null }));

  app.delete('/api/jobs/:id', async (req, reply) => {
    const job = jobs.get(req.params.id);
    if (!job) return reply.code(404).send({ error: 'No existe' });
    if (queue.includes(job)) {
      // Aún esperaba: solo sale de la fila
      queue.splice(queue.indexOf(job), 1);
      batch = batch.filter((j) => j !== job);
      jobs.delete(job.id);
      if (job.file) await fsp.rm(job.file, { force: true });
    } else job.cancel();
    return { ok: true };
  });

  // ---------- Historial
  app.get('/api/transcripts', () => store.listTranscripts());
  app.get('/api/transcripts/:id', async (req, reply) => {
    const t = await store.getTranscript(req.params.id);
    return t ? { ...t, ...store.rhythm(t) } : reply.code(404).send({ error: 'No existe' });
  });
  app.patch('/api/transcripts/:id', async (req, reply) => {
    const t = await store.updateTranscript(req.params.id, req.body ?? {});
    return t ? { ...t, ...store.rhythm(t) } : reply.code(404).send({ error: 'No existe' });
  });
  app.post('/api/transcripts/delete', async (req) => {
    const ids = req.body?.ids;
    if (req.body?.all === true) return { deleted: await store.deleteAllTranscripts() };
    if (!Array.isArray(ids) || !ids.length) throw new store.InputError('Faltan los ids');
    return { deleted: await store.deleteTranscripts(ids) };
  });
  // Guarda el .txt en la carpeta de salida de Ajustes
  app.post('/api/transcripts/:id/export', async (req, reply) => {
    const t = await store.getTranscript(req.params.id);
    if (!t) return reply.code(404).send({ error: 'No existe' });
    const { outputDir } = await store.getConfig();
    const safe = t.title.replace(/[^\p{L}\p{N} _-]+/gu, '').trim().slice(0, 60) || 'guion';
    let file = path.join(outputDir, `${safe}.txt`);
    for (let i = 2; fs.existsSync(file); i++) file = path.join(outputDir, `${safe} (${i}).txt`);
    await fsp.mkdir(outputDir, { recursive: true });
    await fsp.writeFile(file, t.text + '\n');
    return { file };
  });

  // ---------- Categorías
  app.get('/api/categories', () => store.listCategories());
  app.post('/api/categories', (req) => store.createCategory(req.body ?? {}));
  app.patch('/api/categories/:id', async (req, reply) => (await store.updateCategory(req.params.id, req.body ?? {})) ?? reply.code(404).send({ error: 'No existe' }));
  app.delete('/api/categories/:id', async (req, reply) => ((await store.deleteCategory(req.params.id)) ? { ok: true } : reply.code(404).send({ error: 'No existe' })));

  // ---------- Ajustes y sistema
  app.get('/api/config', () => store.getConfig());
  app.patch('/api/config', (req) => store.updateConfig(req.body ?? {}));
  app.get('/api/system', () => runDoctor({ install: false }));
  app.post('/api/system/repair', () => runDoctor({ install: true, deep: true, force: true }));
  app.get('/api/storage', () => storage());
  app.get('/api/browsers', () => browsers());
  // Aviso de la Mac cuando termina algo y la pestaña no está a la vista
  app.post('/api/notify', async (req) => {
    const text = req.body?.text;
    if (typeof text !== 'string' || !text.trim() || text.length > 200) throw new store.InputError('Texto inválido');
    notifyMac(text);
    return { ok: true };
  });
  app.post('/api/choose-folder', async () => {
    const dir = await chooseFolder();
    return dir ? store.updateConfig({ outputDir: dir }) : store.getConfig();
  });
  app.post('/api/open-folder', async () => {
    await openFolder();
    return { ok: true };
  });
  app.get('/api/uninstall', () => uninstallPlan());
  app.post('/api/uninstall', async (req, reply) => {
    if (req.body?.confirm !== 'ELIMINAR') throw new store.InputError('Escribe ELIMINAR para confirmar');
    dropQueue();
    current?.cancel();
    // Se borra después de que la respuesta llegó al navegador
    reply.raw.once('finish', async () => {
      await uninstall();
      onUninstalled?.();
    });
    return { ok: true };
  });

  // ---------- Pestañas abiertas: cada una mantiene esta conexión mientras vive
  let tabs = 0;
  let emptySince = Date.now();
  app.get('/api/presence', (req, reply) => {
    reply.hijack();
    const res = reply.raw;
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
    res.write(': hola\n\n');
    tabs++;
    const ping = setInterval(() => res.write(': ping\n\n'), 30_000);
    req.raw.on('close', () => {
      clearInterval(ping);
      if (--tabs === 0) emptySince = Date.now();
    });
  });

  // ---------- Versión nueva: se instala sola y la pestaña se recarga
  app.get('/api/update', () => checkUpdate());
  app.post('/api/update', async (req, reply) => {
    const u = await checkUpdate(true);
    if (!u.available) throw new store.InputError('Ya tienes la última versión');
    dropQueue();
    current?.cancel();
    reply.raw.once('finish', () => onUpdate?.(u.latest));
    return { ok: true, version: u.latest };
  });

  app.post('/api/shutdown', async (req, reply) => {
    dropQueue();
    current?.cancel();
    reply.raw.once('finish', () => onShutdown?.());
    return { ok: true };
  });

  if (idleMs) {
    let lastTick = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      // Si la Mac durmió, el reloj saltó: se cuenta desde que despertó
      if (now - lastTick > 60_000) emptySince = now;
      lastTick = now;
      if (tabs === 0 && !busy() && now - emptySince > idleMs) onShutdown?.();
    }, Math.min(15_000, idleMs));
    timer.unref();
  }

  await app.listen({ port, host: '127.0.0.1' });
  return { app, token, url: `http://localhost:${port}` };
}
