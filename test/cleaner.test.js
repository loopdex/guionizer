import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clean } from '../src/cleaner/index.js';

test('quita sonidos de muletilla', () => {
  const r = clean('Eh, hoy te voy a enseñar, mmm, tres cambios.');
  assert.equal(r.text, 'Hoy te voy a enseñar, tres cambios.');
  assert.equal(r.removedFillers, 2);
});

test('quita muletillas sueltas entre comas, no la palabra con sentido', () => {
  const r = clean('Bueno, este, el café es bueno. Este local, o sea, funciona.');
  assert.equal(r.text, 'El café es bueno. Este local, funciona.');
  assert.equal(r.removedFillers, 3);
});

test('quita repeticiones seguidas', () => {
  const r = clean('Lo que que tienes que hacer es es muy simple.');
  assert.equal(r.text, 'Lo que tienes que hacer es muy simple.');
  assert.equal(r.removedRepeats, 2);
});

test('repeticiones con acentos', () => {
  assert.equal(clean('Está está bien.').text, 'Está bien.');
});

test('agrega ¿ y ¡ en español y mayúsculas', () => {
  const r = clean('tu cafetería tiene clientes? qué bien! listo');
  assert.equal(r.text, '¿Tu cafetería tiene clientes? ¡Qué bien! Listo.');
});

test('en inglés no quita muletillas ni agrega ¿', () => {
  const r = clean('so, um, does it work? yes yes it does', { lang: 'en' });
  assert.equal(r.text, 'So, um, does it work? Yes it does.');
  assert.equal(r.removedFillers, 0);
  assert.equal(r.removedRepeats, 1);
});

test('quita alucinaciones de Whisper', () => {
  const r = clean('[Música] Hola a todos. Subtítulos realizados por la comunidad de Amara.org');
  assert.equal(r.text, '[Música]\n\nHola a todos.');
});

test('arma párrafos de 3 frases', () => {
  const r = clean('Uno. Dos. Tres. Cuatro.', { format: 'parrafos' });
  assert.equal(r.text, 'Uno. Dos. Tres.\n\nCuatro.');
  assert.equal(r.words, 4);
});

test('respeta las opciones apagadas', () => {
  const r = clean('Eh, hola hola.', { fillers: false, repeats: false, format: 'corrido' });
  assert.equal(r.text, 'Eh, hola hola.');
});

test('texto vacío', () => {
  assert.deepEqual(clean('   '), { text: '', words: 0, removedFillers: 0, removedRepeats: 0 });
});

test('los números de lista no cortan las frases', () => {
  const r = clean('Tres cambios. 1. Pon lo más vendido arriba. 2. Escribe el precio grande.', { format: 'corrido' });
  assert.equal(r.text, 'Tres cambios. 1. Pon lo más vendido arriba. 2. Escribe el precio grande.');
  const p = clean('Uno. Dos. 1. Tres cuatro. Cinco.', { format: 'parrafos' });
  assert.equal(p.text, 'Uno. Dos. 1. Tres cuatro.\n\nCinco.');
});

test('no corta decimales', () => {
  const { text } = clean('caminar le da como 1.5 de su peso, correr solo 2.5 pero hay que saltar');
  assert.match(text, /1\.5 de su peso/);
  assert.match(text, /2\.5 pero/);
});

// Texto real de un Reel (Whisper, sin limpiar)
const REEL = 'Para que el hueso de tu mamá se regenere, necesita de 3 a 4 veces su peso corporal. Suena muchísimo, ¿verdad? Pero es el estímulo que el hueso necesita para regenerarse, te lo pongo en números. Caminar le da a tu mamá como 1.5 de su peso corporal, correr solo 2.5. Pero para llegar a 3 o 4 veces su peso, hay que hacer impacto de verdad. Bajar las escaleras a pisotones, saltar o hill drops. Y ese es el punto, el hueso es tejido vivo y solo crea más densidad cuando siente la carga. Si tu mamá solo camina, su hueso no recibe esa señal y cada año pierde más densidad. Y ojo, esto no significa que tu mamá se tenga que poner a hacer parkour mañana. Eso se dosifica según como esté ella y se progresa poco a poco. Justo eso es lo que hacemos en Limitless Edging. Somos un equipo de tres fisioterapeutas que evalúa el caso de tu mamá. Así como las más de 150 mamás que han entrenado con nosotros. Si quieres que ayudemos a tu mamá, comenta huesos fuertes y te mando una clase.';

test('arma el guion: gancho, desarrollo, cierre y CTA', () => {
  const { text } = clean(REEL);
  const parts = text.split(/\n\n(?=[A-Z]+\n)/).map((p) => p.split('\n')[0]);
  assert.deepEqual(parts, ['GANCHO', 'DESARROLLO', 'CIERRE', 'CTA']);
  assert.match(text, /^GANCHO\nPara que el hueso.*corporal\. Suena muchísimo, ¿verdad\?\n\nDESARROLLO\nPero es el estímulo/);
  assert.match(text, /\n\nY ojo, esto no significa/, 'nuevo párrafo al cambiar de idea');
  assert.match(text, /CIERRE\nJusto eso es lo que hacemos/);
  assert.match(text, /CTA\nSi quieres que ayudemos a tu mamá, comenta huesos fuertes/);
});

test('sin llamado a la acción no inventa un CTA', () => {
  const { text } = clean('Hoy te cuento algo. Primero mira esto. Luego aquello. Y al final esto otro. Eso es todo por hoy.');
  assert.doesNotMatch(text, /CTA/);
});

test('marca pausas y música, y no las cuenta como palabras', () => {
  const r = clean('Hola a todos. [Pausa] Esto es una prueba. ♪ la la ♪ Gracias.', { format: 'corrido' });
  assert.equal(r.text, 'Hola a todos. [Pausa] Esto es una prueba. [Música] Gracias.');
  assert.equal(r.words, 8);
});

test('la lista de muletillas se puede editar', () => {
  assert.equal(clean('Literal, esto funciona.', { fillerWords: ['literal'] }).text, 'Esto funciona.');
  assert.equal(clean('Bueno, esto funciona.', { fillerWords: [] }).text, 'Bueno, esto funciona.');
});

test('un decimal al final de la frase no la pega con la siguiente', () => {
  // Si «2.5.» no cerrara la frase, serían 3 frases en un solo párrafo
  assert.equal(clean('Corre 2.5. Salta. Nada. Camina.', { format: 'parrafos' }).text, 'Corre 2.5. Salta. Nada.\n\nCamina.');
});

test('encuentra el gancho y cuándo termina de decirse', async () => {
  const { section, endsAt } = await import('../src/cleaner/structure.js');
  const text = 'GANCHO\nEsto es el gancho. ¿Verdad?\n\nDESARROLLO\nResto.\n\nCTA\nComenta.';
  assert.equal(section(text, 'GANCHO'), 'Esto es el gancho. ¿Verdad?');
  assert.equal(section(text, 'CTA'), 'Comenta.');
  assert.equal(section(text, 'CIERRE'), '');
  const segments = [
    { start: 0, end: 2, text: 'Este, esto es el gancho.' },
    { start: 2, end: 3, text: '¿Verdad?' },
    { start: 3, end: 9, text: 'Resto. Comenta.' },
  ];
  assert.equal(endsAt('Esto es el gancho. ¿Verdad?', segments), 3, 'salta la muletilla «Este»');
  assert.equal(endsAt('Esto es el gancho.', segments), 2);
  assert.equal(endsAt('nada que ver', segments), null);
});

test('el gancho no se lleva una frase corta que ya empieza el desarrollo', () => {
  const raw = '¿Sabías que puedes pasar a texto lo que dice cualquier creador? Primero, copias el link. Después, lo pegas en la app. Whisper lo transcribe en tu Mac. Así que ya no escribes a mano.';
  const { text } = clean(raw, { format: 'guion' });
  assert.match(text, /^GANCHO\n¿Sabías que puedes pasar a texto lo que dice cualquier creador\?\n\nDESARROLLO\nPrimero, copias el link\./);
});
