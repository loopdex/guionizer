import fs from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import readline from 'node:readline/promises';
import { spawn } from 'node:child_process';
import { HOME, PKG_ROOT } from './paths.js';
import { runDoctor } from './doctor/index.js';
import { createServer, findPort } from './server/index.js';
import { removeHome, uninstall, uninstallPlan } from './system.js';
import { ensureApp, runningUrl, RUNNING_FILE } from './launcher.js';

const tty = process.stdout.isTTY;
const c = (code) => (s) => (tty ? `\x1b[${code}m${s}\x1b[0m` : s);
const red = c('38;2;229;23;63');
const green = c('32');
const amber = c('33');
const gray = c('90');
const bold = c('1');

const CAT = `
  ${gray('/\\_/\\')}      ${bold('Guionizer')} ${gray('by Loopdex')}
 ${gray('(')} ● ● ${gray(')')}     Del Reel al ${red('guion')} en segundos
  ${gray('>')} ${red('▾')} ${gray('<')}
`;

const STATUS = { ok: green('OK'), warn: amber('aviso'), missing: red('falta'), error: red('error') };
const mb = (n) => `${(n / 1024 ** 2).toFixed(0)} MB`;

function blocks(done, total, n = 10) {
  const k = total ? Math.round((done / total) * n) : 0;
  return '▮'.repeat(k) + gray('▯'.repeat(n - k));
}

function printTool(r) {
  if (tty) process.stdout.write('\r\x1b[2K');
  const line = ` [ ${r.name.padEnd(13)} ${(r.version ?? '—').padEnd(12)} ${STATUS[r.status]} ]`;
  console.log(r.status === 'ok' ? line : `${line} ${gray(r.note)}`);
}

function printProgress({ id, action, done, total }) {
  if (!tty) return;
  const size = total ? ` ${mb(done)} / ${mb(total)}` : '';
  process.stdout.write(`\r\x1b[2K [ ${id.padEnd(13)} ${action.toLowerCase()} ${total ? blocks(done, total) : ''}${size} ]`);
}

async function version() {
  return JSON.parse(await fs.readFile(new URL('package.json', `file://${PKG_ROOT}/`), 'utf8')).version;
}

async function confirm(question, expected) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await rl.question(question);
  rl.close();
  return answer.trim() === expected;
}

const openUrl = (url) => !process.env.GUIONIZER_NO_OPEN && spawn('open', [url], { stdio: 'ignore', detached: true }).unref();
const notify = (msg) => spawn('osascript', ['-e', `display notification ${JSON.stringify(msg)} with title "Guionizer"`], { stdio: 'ignore' });

/** app: abierto desde la app de Aplicaciones, sin Terminal; se apaga solo si no hay pestañas */
async function start({ app = false } = {}) {
  const already = await runningUrl();
  if (already) {
    console.log(`\n Guionizer ya está abierto en ${bold(already)}\n`);
    return openUrl(already);
  }
  console.log(CAT);
  let warned = false;
  const onProgress = (p) => {
    if (app && !warned) {
      warned = true;
      notify('Guionizer está descargando lo que le falta. Se abrirá solo cuando termine.');
    }
    printProgress(p);
  };
  const results = await runDoctor({ install: true, onTool: printTool, onProgress });
  const broken = results.filter((r) => r.status === 'error' || r.status === 'missing');
  if (broken.length) {
    console.log(`\n ${red('No se pudo dejar todo listo.')} Revisa tu conexión y corre ${bold('guionizer doctor')}.\n`);
  }
  const port = await findPort();
  const shutdown = async (code = 0) => {
    await fs.rm(RUNNING_FILE, { force: true }).catch(() => {});
    console.log(gray('\n Guionizer se apagó. Hasta pronto.\n'));
    process.exit(code);
  };
  const { url } = await createServer({
    port,
    onUninstalled: () => {
      console.log(`\n ${bold('Guionizer se desinstaló.')} Se borró ${HOME} y el programa.`);
      shutdown();
    },
    onShutdown: () => shutdown(),
    onUpdate: (latest) => {
      // La versión nueva arranca cuando esta ya se apagó; la pestaña abierta se recarga sola
      const npx = path.join(path.dirname(process.execPath), 'npx');
      const log = path.join(HOME, 'guionizer.log');
      spawn('/bin/sh', ['-c', 'sleep 2; exec "$0" --yes "guionizer@$1" --app > "$2" 2>&1', existsSync(npx) ? npx : 'npx', latest, log], {
        detached: true,
        stdio: 'ignore',
        env: { ...process.env, GUIONIZER_NO_OPEN: '1' },
      }).unref();
      console.log(`\n Actualizando a Guionizer ${latest}…`);
      shutdown();
    },
    idleMs: app ? Number(process.env.GUIONIZER_IDLE_MS) || 5 * 60_000 : 0,
  });
  await fs.mkdir(HOME, { recursive: true });
  await fs.writeFile(RUNNING_FILE, JSON.stringify({ pid: process.pid, url }));
  const made = await ensureApp(await version()).catch(() => null);
  if (made?.created) {
    console.log(`\n ${green('✓')} Creé la app ${bold('Guionizer')} en ${made.path.replace(/\/Guionizer\.app$/, '')}.`);
    console.log('   Desde ahora ábrelo desde Launchpad, Spotlight o el Dock, sin la Terminal.');
  }
  console.log(`\n → Abriendo ${bold(url)}`);
  console.log(gray('   Para cerrar Guionizer presiona Ctrl+C.\n'));
  openUrl(url);
  process.on('SIGINT', () => shutdown());
  process.on('SIGTERM', () => shutdown());
}

async function doctor() {
  console.log(CAT);
  console.log(gray(' Revisando y reparando todo, con la huella completa del modelo…\n'));
  const results = await runDoctor({ install: true, deep: true, force: true, onTool: printTool, onProgress: printProgress });
  const bad = results.filter((r) => r.status !== 'ok');
  console.log(bad.length ? `\n ${amber(`${bad.length} con aviso o error.`)}\n` : `\n ${green('Todo listo.')}\n`);
  process.exitCode = results.some((r) => r.status === 'error' || r.status === 'missing') ? 1 : 0;
}

async function reset() {
  console.log(`\n Esto borra ${bold(HOME)}: herramientas, modelo, ajustes, categorías e historial.`);
  if (!(await confirm(` Escribe ${bold('ELIMINAR')} para confirmar: `, 'ELIMINAR'))) return console.log(' Cancelado.\n');
  await removeHome();
  console.log(` ${green('Listo.')} La próxima vez que abras Guionizer empieza de cero.\n`);
}

async function uninstallCmd() {
  const plan = await uninstallPlan();
  console.log(`\n Se va a borrar:`);
  console.log(`  ${HOME}  ${gray(`(${mb(plan.total)}, ${plan.transcripts} transcripciones)`)}`);
  console.log(`  El programa Guionizer  ${gray({ npx: '(caché de npx)', global: '(npm global)', app: '(dentro de la app)', dev: '(modo desarrollo: el código no se borra)' }[plan.install])}`);
  for (const a of plan.apps) console.log(`  ${a}`);
  console.log(gray('  Node.js no se toca.'));
  if (!(await confirm(`\n Escribe ${bold('ELIMINAR')} para confirmar: `, 'ELIMINAR'))) return console.log(' Cancelado.\n');
  const kind = await uninstall();
  console.log(` ${green('Guionizer se desinstaló.')}${kind === 'dev' ? gray(' (En modo desarrollo el código no se borra.)') : ''}\n`);
}

const HELP = `
 Uso: guionizer [comando]

   (sin comando)   Revisa las herramientas y abre la interfaz
   doctor          Revisa todo a fondo y repara lo que esté roto
   reset           Borra ~/.guionizer y empieza de cero
   uninstall       Borra ~/.guionizer y el programa
   --version       Muestra la versión
`;

export async function main(args) {
  const cmd = args[0];
  if (cmd === '--version' || cmd === '-v') return console.log(await version());
  if (cmd === '--help' || cmd === '-h' || cmd === 'help') return console.log(HELP);
  if (!cmd || cmd === '--app') return start({ app: cmd === '--app' });
  if (cmd === 'doctor') return doctor();
  if (cmd === 'reset') return reset();
  if (cmd === 'uninstall') return uninstallCmd();
  console.log(`\n Comando desconocido: ${cmd}`);
  console.log(HELP);
  process.exitCode = 1;
}
