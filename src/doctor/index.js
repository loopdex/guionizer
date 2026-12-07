// Revisor: comprueba cada herramienta, instala lo que falta y actualiza lo viejo. Todo en ~/.guionizer.
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import ffmpegPath from 'ffmpeg-static';
import { HOME, BIN, TMP, YTDLP, WHISPER, MODEL, CACHE_FILE, PKG_ROOT } from '../paths.js';
import { download, sha256File } from './download.js';
import { getConfig } from '../store/index.js';

const run = promisify(execFile);
const DAY = 24 * 60 * 60 * 1000;
const MIN_NODE = 22;

async function exists(file) {
  return fs.access(file).then(() => true, () => false);
}

async function readCache() {
  try {
    return JSON.parse(await fs.readFile(CACHE_FILE, 'utf8'));
  } catch {
    return {};
  }
}

async function writeCache(patch) {
  const cache = { ...(await readCache()), ...patch };
  await fs.mkdir(HOME, { recursive: true });
  await fs.writeFile(CACHE_FILE, JSON.stringify(cache, null, 2));
  return cache;
}

async function version(cmd, args = ['--version'], timeout = 15000) {
  try {
    const { stdout } = await run(cmd, args, { timeout });
    return stdout.trim().split('\n')[0];
  } catch {
    return null;
  }
}

// La versión nueva de yt-dlp se consulta como mucho una vez al día
async function latestYtDlp(force) {
  const cache = await readCache();
  if (!force && cache.ytdlpLatest && Date.now() - cache.ytdlpCheckedAt < DAY) return cache.ytdlpLatest;
  try {
    const res = await fetch(YTDLP.latestApi, { headers: { accept: 'application/vnd.github+json' }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return cache.ytdlpLatest ?? null;
    const { tag_name } = await res.json();
    await writeCache({ ytdlpLatest: tag_name, ytdlpCheckedAt: Date.now() });
    return tag_name;
  } catch {
    return cache.ytdlpLatest ?? null; // sin internet seguimos con lo que haya
  }
}

/** Ruta del yt-dlp a usar: el propio, o el del sistema si el usuario lo eligió en Ajustes */
export async function ytdlpPath() {
  const cfg = await getConfig();
  return cfg.ownYtDlp ? YTDLP.file : 'yt-dlp';
}

export { ffmpegPath };

// ---------- Revisión de cada herramienta. Cada una devuelve { id, name, version, status, note }

function checkNode() {
  const v = process.versions.node;
  const ok = Number(v.split('.')[0]) >= MIN_NODE;
  return { id: 'node', name: 'Node.js', version: v, status: ok ? 'ok' : 'warn', note: ok ? `Mínimo ${MIN_NODE}` : `Instala Node ${MIN_NODE} o más desde nodejs.org` };
}

async function checkYtDlp({ install, force, onProgress }) {
  const base = { id: 'yt-dlp', name: 'yt-dlp' };
  const cfg = await getConfig();
  if (!cfg.ownYtDlp) {
    const v = await version('yt-dlp');
    return { ...base, version: v, status: v ? 'ok' : 'error', note: v ? 'El de tu sistema' : 'No se encontró yt-dlp en tu sistema' };
  }
  let v = (await exists(YTDLP.file)) ? await version(YTDLP.file) : null;
  const latest = await latestYtDlp(force);
  if (v && (!latest || latest === v)) return { ...base, version: v, status: 'ok', note: 'Al día' };
  if (!install) {
    return v ? { ...base, version: v, status: 'warn', note: `Hay versión nueva: ${latest}` } : { ...base, version: null, status: 'missing', note: 'Falta' };
  }
  if (!latest) return v ? { ...base, version: v, status: 'ok', note: 'Sin conexión' } : { ...base, version: null, status: 'missing', note: 'Falta, y no hay conexión' };
  const action = v ? 'Actualizando' : 'Instalando';
  try {
    await installYtDlp(latest, (d, t) => onProgress?.({ id: base.id, action, done: d, total: t }));
  } catch (e) {
    if (v) return { ...base, version: v, status: 'warn', note: 'No se pudo actualizar; se usa la versión actual' };
    throw e;
  }
  onProgress?.({ id: base.id, action: 'Preparando' });
  v = await version(YTDLP.file, ['--version'], 90000); // la primera vez macOS lo revisa (~20 s)
  if (!v) return { ...base, version: null, status: 'error', note: 'No arranca después de instalarlo' };
  return { ...base, version: v, status: 'ok', note: 'Al día' };
}

// Baja el zip, lo verifica contra las huellas oficiales de yt-dlp y reemplaza la carpeta de golpe
async function installYtDlp(tag, onProgress) {
  const sums = await (await fetch(YTDLP.sums(tag), { signal: AbortSignal.timeout(15000) })).text();
  const sha256 = sums.split('\n').find((l) => l.trim().endsWith(' yt-dlp_macos.zip'))?.split(/\s+/)[0];
  if (!sha256) throw new Error('No se encontró la huella oficial de yt-dlp');
  const zip = path.join(TMP, `yt-dlp-${tag}.zip`);
  const staging = YTDLP.dir + '.new';
  try {
    await download(YTDLP.url(tag), zip, { sha256, onProgress });
    await fs.rm(staging, { recursive: true, force: true });
    await run('ditto', ['-x', '-k', zip, staging]);
    await fs.rm(YTDLP.dir, { recursive: true, force: true });
    await fs.rename(staging, YTDLP.dir);
  } finally {
    await fs.rm(zip, { force: true });
    await fs.rm(staging, { recursive: true, force: true });
  }
}

async function checkFfmpeg() {
  const v = ffmpegPath ? await version(ffmpegPath, ['-version']) : null;
  const num = v?.match(/ffmpeg version (\S+)/)?.[1] ?? null;
  return { id: 'ffmpeg', name: 'ffmpeg', version: num, status: num ? 'ok' : 'error', note: num ? 'Incluido en el paquete' : 'Reinstala Guionizer' };
}

async function checkWhisper({ install, onProgress }) {
  const base = { id: 'whisper', name: 'whisper.cpp' };
  const marker = WHISPER.file + '.version';
  const installed = (await exists(WHISPER.file)) && (await fs.readFile(marker, 'utf8').catch(() => '')).trim();
  if (installed === WHISPER.version) return { ...base, version: installed, status: 'ok', note: 'GPU Metal' };
  if (!install) return { ...base, version: installed || null, status: installed ? 'warn' : 'missing', note: installed ? `Se actualizará a ${WHISPER.version}` : 'Falta' };
  onProgress?.({ id: base.id, action: installed ? 'Actualizando' : 'Instalando' });
  await download(WHISPER.url, WHISPER.file, {
    sha256: WHISPER.sha256,
    mode: 0o755,
    onProgress: (d, t) => onProgress?.({ id: base.id, action: 'Instalando', done: d, total: t }),
  });
  await fs.writeFile(marker, WHISPER.version);
  return { ...base, version: WHISPER.version, status: 'ok', note: 'GPU Metal' };
}

// La huella completa se calcula al descargar y en `doctor`; en cada arranque basta con tamaño y fecha
async function checkModel({ install, deep, onProgress }) {
  const base = { id: 'model', name: `Modelo ${MODEL.name}` };
  const cache = await readCache();
  const st = await fs.stat(MODEL.file).catch(() => null);
  let ok = st && st.size === MODEL.size;
  if (ok && (deep || cache.modelMtime !== st.mtimeMs)) {
    onProgress?.({ id: base.id, action: 'Verificando' });
    ok = (await sha256File(MODEL.file)) === MODEL.sha256;
    if (ok) await writeCache({ modelMtime: st.mtimeMs });
  }
  if (ok) return { ...base, version: '466 MB', status: 'ok', note: 'Huella SHA-256 verificada' };
  if (!install) return { ...base, version: st ? '466 MB' : null, status: st ? 'error' : 'missing', note: st ? 'La huella SHA-256 no coincide' : 'Falta (466 MB)' };
  onProgress?.({ id: base.id, action: 'Descargando' });
  await download(MODEL.url, MODEL.file, {
    sha256: MODEL.sha256,
    onProgress: (d, t) => onProgress?.({ id: base.id, action: 'Descargando', done: d, total: t || MODEL.size }),
  });
  await writeCache({ modelMtime: (await fs.stat(MODEL.file)).mtimeMs });
  return { ...base, version: '466 MB', status: 'ok', note: 'Huella SHA-256 verificada' };
}

const REGISTRY = process.env.GUIONIZER_REGISTRY || 'https://registry.npmjs.org';
export const newer = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split('-')[0].split('.').map(Number));
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
};

/** ¿Hay una versión nueva de Guionizer en npm? Se consulta como mucho una vez al día */
export async function checkUpdate(force = false) {
  const { version: current } = JSON.parse(await fs.readFile(new URL('package.json', `file://${PKG_ROOT}/`), 'utf8'));
  const cache = await readCache();
  let latest = cache.selfLatest ?? null;
  if (force || !cache.selfCheckedAt || Date.now() - cache.selfCheckedAt >= DAY) {
    try {
      const res = await fetch(`${REGISTRY}/guionizer/latest`, { signal: AbortSignal.timeout(5000) });
      latest = res.ok ? (await res.json()).version : null;
      await writeCache({ selfLatest: latest, selfCheckedAt: Date.now() });
    } catch {} // sin internet: lo que diga la caché
  }
  return { current, latest, available: Boolean(latest && newer(latest, current)) };
}

async function checkSelf() {
  const u = await checkUpdate();
  return u.available
    ? { id: 'guionizer', name: 'Guionizer', version: u.current, status: 'warn', note: `Hay una versión nueva: ${u.latest}` }
    : { id: 'guionizer', name: 'Guionizer', version: u.current, status: 'ok', note: 'Al día' };
}

/**
 * Revisa todo. Con install=true instala y actualiza lo que haga falta.
 * Un fallo en una herramienta no detiene la revisión de las demás.
 * @param {{install?: boolean, deep?: boolean, force?: boolean, onProgress?: Function, onTool?: Function}} opts
 */
export async function runDoctor(opts = {}) {
  await fs.mkdir(BIN, { recursive: true });
  await fs.mkdir(TMP, { recursive: true });
  const checks = [
    [checkNode, 'node', 'Node.js'],
    [checkYtDlp, 'yt-dlp', 'yt-dlp'],
    [checkFfmpeg, 'ffmpeg', 'ffmpeg'],
    [checkWhisper, 'whisper', 'whisper.cpp'],
    [checkModel, 'model', `Modelo ${MODEL.name}`],
    [checkSelf, 'guionizer', 'Guionizer'],
  ];
  const results = [];
  for (const [check, id, name] of checks) {
    let r;
    try {
      r = await check(opts);
    } catch (e) {
      r = { id, name, version: null, status: 'error', note: e.message };
    }
    results.push(r);
    opts.onTool?.(r);
  }
  return results;
}
