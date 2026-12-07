// Motor de limpieza por reglas: quita muletillas y repeticiones, arregla puntuación y arma párrafos.

const L = '\\p{L}\\p{N}';

// Sonidos que nunca son palabras: se quitan siempre
const SOUNDS = new RegExp(`(?<![${L}])(?:e+h+|e+m+|m{2,}|a+h+|u+m+|u+h+)(?![${L}])[,.]?`, 'giu');

// Palabras que solo son muletilla cuando van sueltas entre pausas (comas o inicio de frase)
const SOFT = ['o sea', 'este', 'bueno', 'pues', 'digamos', 'tipo', 'como que'];
const SOFT_RE = new RegExp(`(^|[.!?…]\\s+|,\\s*)(?:${SOFT.join('|')}),\\s*`, 'giu');

// Alucinaciones típicas de Whisper en silencios o música
const NOISE = [
  /\[[^\]]*\]/g,
  /\((?:[^)]*m[uú]sica[^)]*|aplausos|risas)\)/giu,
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
  const guarded = text.replace(/(^|[\s.])(\d{1,2})\.(?=\s)/g, `$1$2${LIST_DOT}`).replace(/(\d)\.(?=\d)/g, `$1${LIST_DOT}`);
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

function toParagraphs(sentences, maxSentences = 3, maxWords = 60) {
  const paragraphs = [];
  let cur = [];
  let words = 0;
  for (const s of sentences) {
    cur.push(s);
    words += s.split(/\s+/).length;
    if (cur.length >= maxSentences || words >= maxWords) {
      paragraphs.push(cur.join(' '));
      cur = [];
      words = 0;
    }
  }
  if (cur.length) paragraphs.push(cur.join(' '));
  return paragraphs;
}

/**
 * @param {string} raw texto de Whisper
 * @param {{lang?: 'es'|'en', fillers?: boolean, repeats?: boolean, paragraphs?: boolean}} opts
 */
export function clean(raw, opts = {}) {
  const { lang = 'es', fillers = true, repeats = true, paragraphs = true } = opts;
  let text = raw;
  for (const re of NOISE) text = text.replace(re, ' ');
  text = tidy(text);

  let removedFillers = 0;
  // La lista de muletillas es solo para español
  if (fillers && lang === 'es') {
    removedFillers += countMatches(text, SOUNDS);
    text = tidy(text.replace(SOUNDS, ' '));
    for (let prev = null; prev !== text;) {
      prev = text;
      removedFillers += countMatches(text, SOFT_RE);
      text = tidy(text.replace(SOFT_RE, '$1'));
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

  const sentences = splitSentences(text).map((s) => fixSentence(s, lang));
  const parts = paragraphs ? toParagraphs(sentences) : [sentences.join(' ')];
  const out = parts.filter(Boolean).join('\n\n');
  const words = out ? out.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length : 0;

  return { text: out, words, removedFillers, removedRepeats };
}
