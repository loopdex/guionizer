import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const STALL_MS = 60_000;

/**
 * Descarga a un .part, verifica la huella y renombra. Si algo falla no queda un archivo a medias.
 * @param {(done: number, total: number) => void} [onProgress]
 */
export async function download(url, dest, { sha256, mode = 0o644, onProgress } = {}) {
  await fsp.mkdir(path.dirname(dest), { recursive: true });
  const part = dest + '.part';
  // Si la conexión se queda callada 60 s se cancela, en vez de esperar para siempre
  const ctrl = new AbortController();
  let stall = setTimeout(() => ctrl.abort(), STALL_MS);
  const hash = createHash('sha256');
  let done = 0;
  try {
    const res = await fetch(url, { redirect: 'follow', signal: ctrl.signal });
    if (!res.ok) throw new Error(`No se pudo descargar ${url} (HTTP ${res.status})`);
    const total = Number(res.headers.get('content-length')) || 0;
    const body = Readable.fromWeb(res.body);
    body.on('data', (chunk) => {
      clearTimeout(stall);
      stall = setTimeout(() => ctrl.abort(), STALL_MS);
      hash.update(chunk);
      done += chunk.length;
      onProgress?.(done, total);
    });
    await pipeline(body, fs.createWriteStream(part, { mode }));
    const got = hash.digest('hex');
    if (sha256 && got !== sha256) throw new Error(`La huella de ${path.basename(dest)} no coincide`);
    await fsp.rename(part, dest);
    return got;
  } catch (e) {
    await fsp.rm(part, { force: true });
    if (ctrl.signal.aborted) throw new Error(`La descarga de ${path.basename(dest)} se detuvo. Revisa tu conexión.`);
    throw e;
  } finally {
    clearTimeout(stall);
  }
}

export async function sha256File(file) {
  const hash = createHash('sha256');
  await pipeline(fs.createReadStream(file), hash);
  return hash.digest('hex');
}
