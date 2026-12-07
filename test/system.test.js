import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { removeHome } from '../src/system.js';

test('no borra la carpeta personal ni una que la contenga', async () => {
  for (const p of [os.homedir(), path.dirname(os.homedir()), '/']) {
    await assert.rejects(removeHome(p), /contiene tu carpeta personal/);
  }
});
