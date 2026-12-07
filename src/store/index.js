// Historial, categorías y ajustes: archivos JSON en ~/.guionizer. Borrar = eliminar el archivo.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { randomUUID } from 'node:crypto';
import { TRANSCRIPTS, CONFIG_FILE, CATEGORIES_FILE } from '../paths.js';
import { spoken, section, endsAt } from '../cleaner/structure.js';
import { DEFAULT_FILLERS } from '../cleaner/index.js';

const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const HEX_RE = /^#[0-9a-f]{6}$/i;
const BROWSERS = ['auto', 'chrome', 'safari', 'firefox', 'brave', 'edge', 'none'];

const FORMATS = ['guion', 'parrafos', 'corrido'];
export const DEFAULT_CONFIG = {
  color: '#E5173F',
  theme: 'dark',
  browser: 'auto',
  ownYtDlp: true,
  cleaning: { fillers: true, repeats: true, format: 'guion', fillerWords: DEFAULT_FILLERS },
  outputDir: path.join(os.homedir(), 'Downloads'),
};

export class InputError extends Error {}

// El id llega del navegador: nunca se usa como ruta sin validarlo
function fileFor(id) {
  if (typeof id !== 'string' || !ID_RE.test(id)) throw new InputError('id inválido');
  return path.join(TRANSCRIPTS, id + '.json');
}

async function readJson(file, fallback) {
  try {
    return JSON.parse(await fs.readFile(file, 'utf8'));
  } catch (e) {
    if (e.code === 'ENOENT') return fallback;
    throw e;
  }
}

// Escribe a un temporal y renombra, para no dejar un JSON a medias si se corta
async function writeJson(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data, null, 2));
  await fs.rename(tmp, file);
}

// ---------- Ajustes
export async function getConfig() {
  const saved = await readJson(CONFIG_FILE, {});
  return { ...DEFAULT_CONFIG, ...saved, cleaning: { ...DEFAULT_CONFIG.cleaning, ...saved.cleaning } };
}

export async function updateConfig(patch) {
  const cur = await getConfig();
  const next = { ...cur };
  if ('color' in patch) {
    if (!HEX_RE.test(patch.color)) throw new InputError('Color inválido');
    next.color = patch.color.toUpperCase();
  }
  if ('theme' in patch) {
    if (!['dark', 'light', 'system'].includes(patch.theme)) throw new InputError('Tema inválido');
    next.theme = patch.theme;
  }
  if ('browser' in patch) {
    if (!BROWSERS.includes(patch.browser)) throw new InputError('Navegador inválido');
    next.browser = patch.browser;
  }
  if ('ownYtDlp' in patch) next.ownYtDlp = Boolean(patch.ownYtDlp);
  if ('outputDir' in patch) {
    if (typeof patch.outputDir !== 'string' || !path.isAbsolute(patch.outputDir)) throw new InputError('Carpeta inválida');
    next.outputDir = patch.outputDir;
  }
  if (patch.cleaning) {
    const c = patch.cleaning;
    for (const k of ['fillers', 'repeats']) if (k in c) next.cleaning = { ...next.cleaning, [k]: Boolean(c[k]) };
    if ('format' in c) {
      if (!FORMATS.includes(c.format)) throw new InputError('Formato inválido');
      next.cleaning = { ...next.cleaning, format: c.format };
    }
    if ('fillerWords' in c) {
      if (!Array.isArray(c.fillerWords) || c.fillerWords.length > 50) throw new InputError('Lista de muletillas inválida');
      const words = [...new Set(c.fillerWords.map((w) => String(w).trim().toLowerCase()))];
      if (words.some((w) => !w || w.length > 40)) throw new InputError('Cada muletilla debe tener entre 1 y 40 letras');
      next.cleaning = { ...next.cleaning, fillerWords: words };
    }
  }
  await writeJson(CONFIG_FILE, next);
  return next;
}

// ---------- Categorías
export async function listCategories() {
  return readJson(CATEGORIES_FILE, []);
}

function checkCategory({ name, color }) {
  if (typeof name !== 'string' || !name.trim() || name.length > 40) throw new InputError('Nombre de categoría inválido');
  if (!HEX_RE.test(color)) throw new InputError('Color inválido');
}

export async function createCategory({ name, color }) {
  checkCategory({ name, color });
  const cats = await listCategories();
  const cat = { id: randomUUID(), name: name.trim(), color: color.toUpperCase() };
  await writeJson(CATEGORIES_FILE, [...cats, cat]);
  return cat;
}

export async function updateCategory(id, patch) {
  const cats = await listCategories();
  const cat = cats.find((c) => c.id === id);
  if (!cat) return null;
  const next = { ...cat, ...('name' in patch ? { name: String(patch.name).trim() } : {}), ...('color' in patch ? { color: String(patch.color).toUpperCase() } : {}) };
  checkCategory(next);
  await writeJson(CATEGORIES_FILE, cats.map((c) => (c.id === id ? next : c)));
  return next;
}

// Borrar una categoría no borra sus transcripciones: pasan a «Sin categoría»
export async function deleteCategory(id) {
  const cats = await listCategories();
  if (!cats.some((c) => c.id === id)) return false;
  for (const t of await listTranscripts()) {
    if (t.categoryId === id) await updateTranscript(t.id, { categoryId: null });
  }
  await writeJson(CATEGORIES_FILE, cats.filter((c) => c.id !== id));
  return true;
}

// ---------- Transcripciones
export async function saveTranscript(data) {
  const t = { id: randomUUID(), categoryId: null, createdAt: new Date().toISOString(), ...data };
  await writeJson(fileFor(t.id), t);
  return t;
}

/** El gancho y cuánto tarda en decirse; se calcula al leer para seguir lo que el usuario edite */
export function rhythm({ text, segments }) {
  const hook = spoken(section(text, 'GANCHO'));
  return { hook, hookSec: hook && segments?.length ? endsAt(hook, segments) : null };
}

export async function getTranscript(id) {
  return readJson(fileFor(id), null);
}

export async function listTranscripts() {
  let files;
  try {
    files = await fs.readdir(TRANSCRIPTS);
  } catch (e) {
    if (e.code === 'ENOENT') return [];
    throw e;
  }
  const items = await Promise.all(
    files.filter((f) => f.endsWith('.json')).map((f) => readJson(path.join(TRANSCRIPTS, f), null)),
  );
  // El listado no lleva los tiempos; el texto va sin formato, solo para buscar
  return items
    .filter(Boolean)
    .map(({ text, segments, ...rest }) => ({ ...rest, ...rhythm({ text, segments }), body: spoken(text) }))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function updateTranscript(id, patch) {
  const t = await getTranscript(id);
  if (!t) return null;
  const next = { ...t };
  if ('title' in patch) {
    if (typeof patch.title !== 'string' || !patch.title.trim()) throw new InputError('Título inválido');
    next.title = patch.title.trim().slice(0, 200);
  }
  if ('text' in patch) {
    if (typeof patch.text !== 'string') throw new InputError('Texto inválido');
    next.text = patch.text;
    next.words = spoken(patch.text).split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
  }
  if ('categoryId' in patch) {
    if (patch.categoryId !== null && !(await listCategories()).some((c) => c.id === patch.categoryId)) {
      throw new InputError('Categoría inexistente');
    }
    next.categoryId = patch.categoryId;
  }
  await writeJson(fileFor(id), next);
  return next;
}

/** Borra para siempre: elimina los archivos del disco, sin Papelera. Devuelve cuántos borró. */
export async function deleteTranscripts(ids) {
  let n = 0;
  for (const id of ids) {
    try {
      await fs.unlink(fileFor(id));
      n++;
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }
  }
  return n;
}

export async function deleteAllTranscripts() {
  const all = await listTranscripts();
  return deleteTranscripts(all.map((t) => t.id));
}
