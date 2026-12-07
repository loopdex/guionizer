// Motor de limpieza por reglas: quita muletillas y repeticiones, arregla puntuación y arma el guion.
import { paragraphs as toParagraphs, structure } from './structure.js';
export { spoken } from './structure.js';

const L = '\\p{L}\\p{N}';

// Sonidos que nunca son palabras: se quitan siempre
const SOUNDS = new RegExp(`(?<![${L}])(?:e+h+|e+m+|m{2,}|a+h+|u+m+|u+h+)(?![${L}])[,.]?`, 'giu');

// Palabras que solo son muletilla cuando van sueltas entre pausas (comas, inicio de frase o una marca)
export const DEFAULT_FILLERS = ['o sea', 'este', 'bueno', 'pues', 'digamos', 'tipo', 'como que'];
const escape = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const softRe = (list) => new RegExp(`(^|[.!?…]\\s+|[${MUSIC}${PAUSE}]\\s*|,\\s*)(?:${list.map(escape).join('|')}),\\s*`, 'giu');

// Marcas del guion: viajan como un carácter privado para que la limpieza no las toque
const MUSIC = '\uE001';
const PAUSE = '\uE002';
const MARKS = { [MUSIC]: '[Música]', [PAUSE]: '[Pausa]' };
const MUSIC_RE = /\[\s*m[uú]sica[^\]]*\]|\(\s*m[uú]sica[^)]*\)|♪[^♪]*♪?/giu;
const PAUSE_RE = /\[pausa\]/giu;

// Alucinaciones típicas de Whisper en silencios o música
const NOISE = [
  /\[[^\]]*\]/g,
  /\((?:aplausos|risas)\)/giu,
  /subt[ií]tulos (?:realizados )?por la comunidad de amara\.org\.?/giu,
  /gracias por ver(?: el video)?\.?\s*$/giu,
];

const REPEAT = new RegExp(`(?<![${L}])([${L}]+)(?:[\\s,]+\\1)+(?![${L}])`, 'giu');

function countMatches(text, re) {
  return (text.match(re) || []).length;
}

function tidy(text) {
  return text
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?…])/g, '$1')
    .replace(/([,;:])(?=[^\s\d])/g, '$1 ')
    .replace(/,\s*([.!?…])/g, '$1')
    .replace(/(^|[.!?…]\s*),\s*/g, '$1')
    .replace(/,(\s*,)+/g, ',')
    .replace(/([¿¡])\s+/g, '$1')
    .trim();
}

// «1.», «2.» al inicio de un punto de lista no terminan la frase
const LIST_DOT = '\u2063';
function splitSentences(text) {
  // Protege números de lista («1.») y decimales («1.5») para no cortar la frase ahí
  // Primero los decimales: así el «5.» de «2.5.» cierra la frase y no parece punto de lista
  const guarded = text.replace(/(\d)\.(?=\d)/g, `$1${LIST_DOT}`).replace(/(^|\s)(\d{1,2})\.(?=\s)/g, `$1$2${LIST_DOT}`);
  return (guarded.match(/[^.!?…]+(?:[.!?…]+|$)/g) ?? []).map((s) => s.replaceAll(LIST_DOT, '.').trim()).filter(Boolean);
}

function fixSentence(s, lang) {
  let out = s;
  if (!/[.!?…]$/.test(out)) out += '.';
  if (lang === 'es') {
    if (out.endsWith('?') && !out.includes('¿')) out = '¿' + out;
    if (out.endsWith('!') && !out.includes('¡')) out = '¡' + out;
  }
  // Mayúscula en la primera letra, aunque vaya después de ¿ o ¡
  return out.replace(/^([¿¡"«]*)(\p{Ll})/u, (_, p, c) => p + c.toUpperCase());
}

/**
 * @param {string} raw texto de Whisper; puede traer «[Pausa]» donde hubo silencio
 * @param {{lang?: 'es'|'en', fillers?: boolean, repeats?: boolean, format?: 'guion'|'parrafos'|'corrido', fillerWords?: string[]}} opts
 */
export function clean(raw, opts = {}) {
  const { lang = 'es', fillers = true, repeats = true, format = 'guion', fillerWords = DEFAULT_FILLERS } = opts;
  let text = raw.replace(MUSIC_RE, ` ${MUSIC} `).replace(PAUSE_RE, ` ${PAUSE} `);
  for (const re of NOISE) text = text.replace(re, ' ');
  // Dos marcas seguidas iguales son una sola; una pausa junto a música sobra
  text = tidy(text.replace(new RegExp(`${MUSIC}(\\s*[${MUSIC}${PAUSE}])+|${PAUSE}(\\s*${PAUSE})+`, 'g'), (m) => m[0]));

  let removedFillers = 0;
  // La lista de muletillas es solo para español
  if (fillers && lang === 'es') {
    removedFillers += countMatches(text, SOUNDS);
    text = tidy(text.replace(SOUNDS, ' '));
    const soft = softRe(fillerWords.length ? fillerWords : ['\uE000']);
    for (let prev = null; prev !== text;) {
      prev = text;
      removedFillers += countMatches(text, soft);
      text = tidy(text.replace(soft, '$1'));
    }
  }

  let removedRepeats = 0;
  if (repeats) {
    text = text.replace(REPEAT, (m, w) => {
      removedRepeats += m.split(/[\s,]+/).length - 1;
      return w;
    });
    text = tidy(text);
  }

  // Piezas: frases limpias y marcas, en orden
  const pieces = [];
  for (const part of text.split(new RegExp(`([${MUSIC}${PAUSE}])`))) {
    if (MARKS[part]) pieces.push({ mark: MARKS[part] });
    else for (const s of splitSentences(part)) pieces.push({ text: fixSentence(s, lang) });
  }
  while (pieces[0]?.mark === '[Pausa]') pieces.shift();
  while (pieces.at(-1)?.mark === '[Pausa]') pieces.pop();

  const out =
    format === 'guion' ? structure(pieces, lang)
    : format === 'parrafos' ? toParagraphs(pieces).join('\n\n')
    : pieces.map((p) => p.text ?? p.mark).join(' ');
  const words = pieces.filter((p) => p.text).reduce((n, p) => n + p.text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length, 0);

  return { text: out, words, removedFillers, removedRepeats };
}
