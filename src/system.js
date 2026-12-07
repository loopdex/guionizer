// Acciones sobre la computadora: abrir la carpeta, medir lo que ocupa y desinstalar.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { spawn, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { HOME, MODELS, BIN, TRANSCRIPTS, PKG_ROOT } from './paths.js';
import { findApps, removeApps, runningFromApp } from './launcher.js';

const run = promisify(execFile);

export function openFolder() {
  return fs.mkdir(HOME, { recursive: true }).then(() => {
    spawn('open', [HOME], { stdio: 'ignore', detached: true }).unref();
  });
}

async function dirSize(dir) {
  let total = 0;
  let entries;
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return 0;
  }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) total += await dirSize(p);
    else if (e.isFile()) total += (await fs.stat(p)).size;
  }
  return total;
}

/** Abre la ventana nativa de macOS para elegir carpeta. Devuelve null si el usuario cancela. */
export async function chooseFolder() {
  try {
    const { stdout } = await run('osascript', ['-e', 'POSIX path of (choose folder with prompt "Carpeta para los guiones")'], { timeout: 5 * 60 * 1000 });
    return stdout.trim().replace(/\/$/, '') || null;
  } catch {
    return null;
  }
}

export async function storage() {
  const [models, bin, history, all] = await Promise.all([dirSize(MODELS), dirSize(BIN), dirSize(TRANSCRIPTS), dirSize(HOME)]);
  const count = (await fs.readdir(TRANSCRIPTS).catch(() => [])).filter((f) => f.endsWith('.json')).length;
  return { path: HOME, total: all, models, bin, history, other: Math.max(0, all - models - bin - history), transcripts: count };
}

/** Cómo se instaló el paquete: por npx (carpeta en la caché), global con npm, o en desarrollo */
export async function installKind() {
  if (runningFromApp()) return { kind: 'app' };
  const npx = PKG_ROOT.match(/^(.*[\\/]_npx[\\/][^\\/]+)[\\/]/);
  if (npx) return { kind: 'npx', dir: npx[1] };
  try {
    const { stdout } = await run('npm', ['root', '-g'], { timeout: 10000 });
    if (PKG_ROOT.startsWith(stdout.trim())) return { kind: 'global' };
  } catch {}
  return { kind: 'dev' };
}

/** Lo que se va a borrar, para mostrarlo antes de confirmar */
export async function uninstallPlan() {
  const st = await storage();
  const inst = await installKind();
  return { ...st, install: inst.kind, apps: await findApps() };
}

/**
 * Borra ~/.guionizer completo y el programa. Node.js no se toca.
 * Se llama después de responder al navegador; al final el proceso se apaga.
 */
/** Borra la carpeta de datos. Se niega si GUIONIZER_HOME apunta a tu carpeta personal o a una que la contiene. */
export async function removeHome(home = HOME) {
  const rel = path.relative(path.resolve(home), os.homedir());
  if (!rel || !rel.startsWith('..')) throw new Error(`No se borra ${home}: contiene tu carpeta personal.`);
  await fs.rm(home, { recursive: true, force: true });
}

export async function uninstall() {
  await removeHome();
  await removeApps();
  const inst = await installKind();
  if (inst.kind === 'npx') {
    await fs.rm(inst.dir, { recursive: true, force: true });
  } else if (inst.kind === 'global') {
    // npm borra la carpeta donde corre este proceso, por eso va desacoplado
    spawn('npm', ['uninstall', '-g', 'guionizer'], { stdio: 'ignore', detached: true }).unref();
  }
  return inst.kind;
}

// Navegadores de los que yt-dlp sabe sacar la sesión: [id de macOS, nombre, app, opción de yt-dlp]
const KNOWN_BROWSERS = [
  ['com.google.chrome', 'Chrome', 'Google Chrome.app', 'chrome'],
  ['com.apple.safari', 'Safari', 'Safari.app', 'safari'],
  ['org.mozilla.firefox', 'Firefox', 'Firefox.app', 'firefox'],
  ['com.brave.browser', 'Brave', 'Brave Browser.app', 'brave'],
  ['com.microsoft.edgemac', 'Edge', 'Microsoft Edge.app', 'edge'],
  ['com.operasoftware.opera', 'Opera', 'Opera.app', 'opera'],
  // Opera GX guarda la sesión en otra carpeta, con la misma llave de Opera
  ['com.operasoftware.operagx', 'Opera GX', 'Opera GX.app', `opera:${path.join(os.homedir(), 'Library/Application Support/com.operasoftware.OperaGX')}`],
  ['com.vivaldi.vivaldi', 'Vivaldi', 'Vivaldi.app', 'vivaldi'],
];

/** Los navegadores instalados, con el principal de la Mac primero */
export async function browsers() {
  let main = 'com.apple.safari'; // si nunca se cambió, el principal es Safari
  try {
    const plist = path.join(os.homedir(), 'Library/Preferences/com.apple.LaunchServices/com.apple.launchservices.secure.plist');
    const { stdout } = await run('plutil', ['-convert', 'json', '-o', '-', plist]);
    main = JSON.parse(stdout).LSHandlers?.find((h) => h.LSHandlerURLScheme === 'https')?.LSHandlerRoleAll?.toLowerCase() ?? main;
  } catch {}
  const dirs = ['/Applications', path.join(os.homedir(), 'Applications')];
  const found = [];
  for (const [id, name, app, spec] of KNOWN_BROWSERS) {
    if (await Promise.any(dirs.map((d) => fs.access(path.join(d, app)))).then(() => true, () => false)) found.push({ id, name, spec, main: id === main });
  }
  return found.sort((a, b) => b.main - a.main);
}

/** Aviso de la Mac. El texto va como argumento, nunca dentro del script */
export function notifyMac(text) {
  spawn('osascript', ['-e', 'on run argv', '-e', 'display notification (item 1 of argv) with title "Guionizer"', '-e', 'end run', text], { stdio: 'ignore' }).on('error', () => {});
}
