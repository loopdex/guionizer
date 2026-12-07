import { test } from 'node:test';
import assert from 'node:assert/strict';
import { contrast, legiblePrimary, onColor } from '../ui/src/theme.js';

test('el rojo por defecto se queda igual y lleva texto blanco', () => {
  assert.equal(legiblePrimary('#E5173F'), '#E5173F');
  assert.equal(onColor('#E5173F'), '#FFFFFF');
});

test('un color muy oscuro se aclara hasta leerse sobre el fondo', () => {
  const c = legiblePrimary('#1A1A40');
  assert.notEqual(c, '#1A1A40');
  assert.ok(contrast(c, '#0A0A0B') >= 3);
});

test('sobre colores claros el texto va en negro', () => {
  assert.equal(onColor('#FFB020'), '#0A0A0B');
  assert.equal(onColor('#22C55E'), '#0A0A0B');
});

test('en modo claro oscurece los colores que no se leen sobre blanco', () => {
  const c = legiblePrimary('#FFB020', 'light');
  assert.ok(contrast(c, '#FFFFFF') >= 3, `${c} debe leerse sobre blanco`);
  assert.equal(legiblePrimary('#E5173F', 'light'), '#E5173F', 'el rojo ya se lee y no cambia');
});
