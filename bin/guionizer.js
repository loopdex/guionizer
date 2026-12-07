#!/usr/bin/env node
// Punto de entrada. Revisa Node antes de cargar nada que pueda no funcionar en versiones viejas.
import { execFileSync } from 'node:child_process';

// Abierto desde la app no hay Terminal: el error se muestra en una ventana de macOS
function fail(msg) {
  console.error(`\n  ${msg}\n`);
  if (process.argv.includes('--app')) {
    try {
      execFileSync('osascript', ['-e', `display alert "Guionizer" message ${JSON.stringify(msg)}`]);
    } catch {}
  }
  process.exit(1);
}

const major = Number(process.versions.node.split('.')[0]);
if (major < 22) fail(`Guionizer necesita Node.js 22 o más. Tienes ${process.versions.node}. Descárgalo de https://nodejs.org e intenta de nuevo.`);
if (process.platform !== 'darwin' || process.arch !== 'arm64') {
  fail('Por ahora Guionizer funciona solo en Mac con chip M. Windows y Linux llegan en v2.');
}
const { main } = await import('../src/cli.js');
await main(process.argv.slice(2)).catch((e) => fail(e.message));
