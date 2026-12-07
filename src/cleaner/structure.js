// Arma el guion: GANCHO, DESARROLLO, CIERRE y CTA, con párrafos que siguen el cambio de idea.
// Recibe piezas ya limpias: frases ({text}) y marcas ({mark: '[Música]' | '[Pausa]'}).

const word = (list) => new RegExp(`(?<![\\p{L}])(?:${list})(?![\\p{L}])`, 'iu');
const start = (list) => new RegExp(`^(?:${list})(?![\\p{L}])`, 'iu');

const RULES = {
  es: {
    cta: word('comenta|coment[aá]lo|escr[ií]be(?:me|nos)?|s[ií]gue(?:me|nos)|guarda(?:lo)?|comp[aá]rte(?:lo)?|comparte|dale like|dale me gusta|link|enlace|bio|perfil|dm|mensaje|suscr[ií]bete|[uú]nete|reg[ií]strate|desc[aá]rga(?:lo)?|agenda|reserva|te (?:mando|env[ií]o|regalo)|m[aá]ndame|ap[uú]ntate|haz clic|da clic|visita'),
    close: start('así que|en resumen|por eso|por lo tanto|recuerda|justo eso|eso es lo que|ya sabes|en conclusión|al final|lo importante|en pocas palabras|y listo|ahora ya'),
    turn: start('pero|y ojo|ojo|ahora|primero|segundo|tercero|además|por ejemplo|en cambio|sin embargo|y ese es|la clave|el problema|el secreto|entonces|otra cosa|lo primero|lo segundo|por último|y por último|finalmente|\\d+\\.'),
  },
  en: {
    cta: word('comment|follow|save this|share|link in|bio|dm me|subscribe|sign up|download|book a|click|visit|join'),
    close: start("so|that's why|remember|in short|bottom line|at the end|and that's"),
    turn: start('but|now|first|second|third|also|for example|however|the key|the problem|the secret|another|finally|\\d+\\.'),
  },
};

/** Solo lo hablado: sin encabezados de partes ni marcas (para títulos, vistas previas y contar palabras) */
export const spoken = (text) => text.replace(/^(?:GANCHO|DESARROLLO|CIERRE|CTA)$/gm, '').replace(/\[(?:Música|Pausa)\]/g, '').replace(/\s+/g, ' ').trim();

const plain = (s) => s.replace(/^[¿¡"«\s]+/, '');
const isSentence = (p) => 'text' in p;
const words = (s) => s.split(/\s+/).length;

/** Párrafos: nuevo al cambiar de idea, en cada punto de lista, cada marca va sola, y nunca más de 3 frases o 60 palabras */
export function paragraphs(pieces, turn = null) {
  const out = [];
  let cur = [];
  let n = 0;
  const flush = () => {
    if (cur.length) out.push(cur.join(' '));
    cur = [];
    n = 0;
  };
  for (const p of pieces) {
    if (!isSentence(p)) {
      flush();
      out.push(p.mark);
      continue;
    }
    if (turn?.test(plain(p.text)) || cur.length >= 3 || n >= 60) flush();
    cur.push(p.text);
    n += words(p.text);
  }
  flush();
  return out;
}

export function structure(pieces, lang = 'es') {
  const r = RULES[lang] ?? RULES.es;
  const idx = pieces.map((p, i) => (isSentence(p) ? i : -1)).filter((i) => i >= 0);
  // Muy corto para tener partes: solo párrafos
  if (idx.length < 4) return paragraphs(pieces, r.turn).join('\n\n');

  // Gancho: la primera frase, y la siguiente si es una reacción corta («Suena muchísimo, ¿verdad?»),
  // no si ya arranca el desarrollo («Primero, copias el link.»)
  let hookEnd = idx[0];
  const second = pieces[idx[1]].text;
  if (words(second) <= 5 && !r.turn.test(plain(second))) hookEnd = idx[1];

  // CTA: desde la primera de las 3 últimas frases que pide algo
  const tail = idx.slice(-3).filter((i) => i > hookEnd);
  const ctaAt = tail.find((i) => r.cta.test(pieces[i].text)) ?? pieces.length;

  // Cierre: en el último tercio, desde una frase que empieza como cierre; deja al menos una frase de desarrollo
  const body = idx.filter((i) => i > hookEnd && i < ctaAt);
  const from = body[Math.max(1, Math.floor(body.length * 0.6))];
  const closeAt = body.find((i) => i >= from && r.close.test(plain(pieces[i].text))) ?? ctaAt;

  const parts = [
    ['GANCHO', pieces.slice(0, hookEnd + 1), null],
    ['DESARROLLO', pieces.slice(hookEnd + 1, closeAt), r.turn],
    ['CIERRE', pieces.slice(closeAt, ctaAt), null],
    ['CTA', pieces.slice(ctaAt), null],
  ];
  return parts
    .filter(([, ps]) => ps.some(isSentence))
    .map(([label, ps, turn]) => `${label}\n${paragraphs(ps, turn).join('\n\n')}`)
    .join('\n\n');
}

/** El texto de una parte del guion (GANCHO, CTA…), o '' si no la tiene */
export const section = (text, label) =>
  text.match(new RegExp(`(?:^|\\n)${label}\\n([\\s\\S]*?)(?=\\n\\n(?:GANCHO|DESARROLLO|CIERRE|CTA)\\n|$)`))?.[1].trim() ?? '';

const norm = (s) => s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];

/** Segundo en que termina de decirse `part` (el inicio del guion), con los tiempos de Whisper. null si no se encuentra */
export function endsAt(part, segments) {
  // Whisper da tiempos por frase: dentro de una, cada palabra se reparte el tiempo por igual
  const heard = segments.flatMap((s) => {
    const w = norm(s.text);
    return w.map((x, i) => ({ x, t: s.start + ((i + 1) / w.length) * (s.end - s.start) }));
  });
  let j = 0;
  let last = null;
  for (const w of norm(part)) {
    // La limpieza quitó muletillas y repeticiones: se busca cada palabra un poco más adelante
    const k = heard.slice(j, j + 6).findIndex((h) => h.x === w);
    if (k < 0) continue;
    j += k + 1;
    last = heard[j - 1].t;
  }
  return last === null ? null : Math.round(last * 10) / 10;
}
