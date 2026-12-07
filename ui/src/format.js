export function mmss(sec = 0) {
  const s = Math.max(0, Math.round(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function size(bytes = 0) {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
  if (bytes >= 1024 ** 2) return `${Math.round(bytes / 1024 ** 2)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

const day = 24 * 60 * 60 * 1000;
const dayStart = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

export function when(iso) {
  const d = new Date(iso);
  const diff = Date.now() - d.getTime();
  if (diff < 60 * 60 * 1000) return `hace ${Math.max(1, Math.round(diff / 60000))} min`;
  if (dayStart(d) === dayStart(new Date())) return `hace ${Math.round(diff / 3600000)} h`;
  if (dayStart(d) === dayStart(new Date(Date.now() - day))) return 'ayer';
  return d.toLocaleDateString('es', { day: 'numeric', month: 'short' }).replace('.', '');
}

/** Grupo por fecha: Hoy, Esta semana, Este mes, Antes */
export function dateGroup(iso) {
  const t = new Date(iso).getTime();
  const today = dayStart(new Date());
  if (t >= today) return 'Hoy';
  if (t >= today - 6 * day) return 'Esta semana';
  if (t >= today - 30 * day) return 'Este mes';
  return 'Antes';
}

export const SOURCES = { instagram: 'Instagram', tiktok: 'TikTok', youtube: 'YouTube', web: 'Otro sitio', file: 'Archivo local' };

// Tiempo de lectura en voz alta (~150 palabras por minuto)
export const readingSec = (words = 0) => Math.round((words / 150) * 60);

export const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// La cuenta que publicó el video, como @usuario cuando el sitio lo tiene
export const account = ({ source: s }) => {
  if (!s?.author) return null;
  const handle = ['instagram', 'tiktok', 'youtube'].includes(s.type) && !/^@|\s/.test(s.author);
  return handle ? `@${s.author}` : s.author;
};

// Un gancho debería atrapar en los primeros 3 segundos
export const HOOK_GOAL = 3;
export const hookTone = (sec) => (sec <= HOOK_GOAL ? 'text-ok' : 'text-warn');
