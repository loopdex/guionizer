#!/usr/bin/env node
// Punto de entrada. Revisa Node antes de cargar nada que pueda no funcionar en versiones viejas.
const major = Number(process.versions.node.split('.')[0]);
if (major < 22) {
  console.error(`\n  Guionizer necesita Node.js 22 o más. Tienes ${process.versions.node}.\n  Descárgalo de https://nodejs.org e intenta de nuevo.\n`);
  process.exit(1);
}
if (process.platform !== 'darwin' || process.arch !== 'arm64') {
  console.error('\n  Por ahora Guionizer funciona solo en Mac con chip M. Windows y Linux llegan en v2.\n');
  process.exit(1);
}
const { main } = await import('../src/cli.js');
await main(process.argv.slice(2)).catch((e) => {
  console.error(`\n  ${e.message}\n`);
  process.exit(1);
});
