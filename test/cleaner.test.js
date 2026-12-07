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
  assert.equal(r.text, 'Hola a todos.');
});

test('arma párrafos de 3 frases', () => {
  const r = clean('Uno. Dos. Tres. Cuatro.');
  assert.equal(r.text, 'Uno. Dos. Tres.\n\nCuatro.');
  assert.equal(r.words, 4);
});

test('respeta las opciones apagadas', () => {
  const r = clean('Eh, hola hola.', { fillers: false, repeats: false, paragraphs: false });
  assert.equal(r.text, 'Eh, hola hola.');
});

test('texto vacío', () => {
  assert.deepEqual(clean('   '), { text: '', words: 0, removedFillers: 0, removedRepeats: 0 });
});

test('los números de lista no cortan las frases', () => {
  const r = clean('Tres cambios. 1. Pon lo más vendido arriba. 2. Escribe el precio grande.', { paragraphs: false });
  assert.equal(r.text, 'Tres cambios. 1. Pon lo más vendido arriba. 2. Escribe el precio grande.');
  const p = clean('Uno. Dos. 1. Tres cuatro. Cinco.');
  assert.equal(p.text, 'Uno. Dos. 1. Tres cuatro.\n\nCinco.');
});

test('no corta decimales', () => {
  const { text } = clean('caminar le da como 1.5 de su peso, correr solo 2.5 pero hay que saltar');
  assert.match(text, /1\.5 de su peso/);
  assert.match(text, /2\.5 pero/);
});
