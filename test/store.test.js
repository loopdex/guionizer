import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const home = await fs.mkdtemp(path.join(os.tmpdir(), 'guionizer-test-'));
process.env.GUIONIZER_HOME = home;
const store = await import('../src/store/index.js');

after(() => fs.rm(home, { recursive: true, force: true }));

test('guarda, lista, edita y borra para siempre', async () => {
  const t = await store.saveTranscript({ title: 'Uno', text: 'Hola mundo.', words: 2 });
  const list = await store.listTranscripts();
  assert.equal(list.length, 1);
  assert.equal(list[0].preview, 'Hola mundo.');
  assert.equal('text' in list[0], false);

  const edited = await store.updateTranscript(t.id, { text: 'Hola otra vez, mundo.' });
  assert.equal(edited.words, 4);

  assert.equal(await store.deleteTranscripts([t.id]), 1);
  await assert.rejects(fs.access(path.join(home, 'transcripts', t.id + '.json')));
  assert.equal((await store.listTranscripts()).length, 0);
});

test('rechaza ids que intentan salir de la carpeta', async () => {
  await assert.rejects(store.getTranscript('../config'), store.InputError);
  await assert.rejects(store.deleteTranscripts(['../../etc/passwd']), store.InputError);
});

test('borrar una categoría deja sus transcripciones sin categoría', async () => {
  const cat = await store.createCategory({ name: 'Ganchos', color: '#e5173f' });
  assert.equal(cat.color, '#E5173F');
  const t = await store.saveTranscript({ title: 'Dos', text: 'Texto.', words: 1 });
  await store.updateTranscript(t.id, { categoryId: cat.id });
  await store.deleteCategory(cat.id);
  assert.equal((await store.getTranscript(t.id)).categoryId, null);
  await assert.rejects(store.updateTranscript(t.id, { categoryId: cat.id }), store.InputError);
  await store.deleteAllTranscripts();
});

test('ajustes con valores por defecto y validación', async () => {
  assert.equal((await store.getConfig()).color, '#E5173F');
  const c = await store.updateConfig({ color: '#22c55e', cleaning: { fillers: false } });
  assert.equal(c.color, '#22C55E');
  assert.equal(c.cleaning.fillers, false);
  assert.equal(c.cleaning.format, 'guion');
  const w = await store.updateConfig({ cleaning: { format: 'corrido', fillerWords: [' Literal ', 'literal', 'básicamente'] } });
  assert.deepEqual(w.cleaning.fillerWords, ['literal', 'básicamente']);
  await assert.rejects(store.updateConfig({ cleaning: { format: 'raro' } }), store.InputError);
  await assert.rejects(store.updateConfig({ cleaning: { fillerWords: [''] } }), store.InputError);
  await assert.rejects(store.updateConfig({ color: 'red' }), store.InputError);
  await assert.rejects(store.updateConfig({ outputDir: 'relativa' }), store.InputError);
});
