// Color primario: legibilidad garantizada (WCAG) sobre el fondo, oscuro o claro.
const BG = { dark: '#0A0A0B', light: '#FFFFFF' };

function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function hex([r, g, b]) {
  return '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('').toUpperCase();
}

export function luminance(color) {
  const [r, g, b] = rgb(color).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

/** Si el color se pierde en el fondo (contraste < 3), lo aclara (modo oscuro) u oscurece (modo claro). */
export function legiblePrimary(color, mode = 'dark') {
  let c = color.toUpperCase();
  for (let i = 0; i < 20 && contrast(c, BG[mode]) < 3; i++) {
    c = hex(rgb(c).map((v) => (mode === 'dark' ? v + (255 - v) * 0.1 : v * 0.9)));
  }
  return c;
}

// «system» sigue al Mac: se recalcula si cambia mientras la pestaña está abierta
const dark = globalThis.matchMedia?.('(prefers-color-scheme: dark)');
let current = null;
dark?.addEventListener('change', () => current && applyTheme(...current));

/** Texto blanco o negro sobre el color, el que tenga más contraste. */
export function onColor(color) {
  return contrast(color, '#FFFFFF') >= contrast(color, '#000000') ? '#FFFFFF' : '#0A0A0B';
}

export function applyTheme(color, theme = 'dark') {
  current = [color, theme];
  const mode = theme === 'system' ? (dark?.matches === false ? 'light' : 'dark') : theme;
  document.documentElement.dataset.theme = mode;
  const primary = legiblePrimary(color, mode);
  const root = document.documentElement.style;
  root.setProperty('--primary', primary);
  root.setProperty('--on-primary', onColor(primary));
  // El ícono de la pestaña también toma el color
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="50" fill="${primary}"/><path d="M22 50 L26 14 L50 32 Z M78 50 L74 14 L50 32 Z" fill="#111113" stroke="#111113" stroke-width="5" stroke-linejoin="round"/><ellipse cx="50" cy="60" rx="34" ry="28" fill="#111113"/><circle cx="37" cy="60" r="11" fill="#F2EEDC"/><circle cx="63" cy="60" r="11" fill="#F2EEDC"/><circle cx="38" cy="61" r="7.5" fill="#111113"/><circle cx="62" cy="61" r="7.5" fill="#111113"/></svg>`;
  document.getElementById('favicon')?.setAttribute('href', 'data:image/svg+xml,' + encodeURIComponent(svg));
}

export const PRESETS = [
  ['Rojo', '#E5173F'], ['Naranja', '#FF7A1A'], ['Ámbar', '#FFB020'], ['Verde', '#22C55E'],
  ['Turquesa', '#14B8A6'], ['Azul', '#3B82F6'], ['Violeta', '#8B5CF6'], ['Rosa', '#EC4899'],
];
