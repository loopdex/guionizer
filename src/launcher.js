// La app «Guionizer» en Aplicaciones: abrirla arranca el servidor por detrás y abre el navegador.
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { HOME, PKG_ROOT } from './paths.js';

const run = promisify(execFile);

// /Applications es la que la gente ve en Finder; si no hay permiso, ~/Applications (Launchpad y Spotlight también la ven)
const APP_DIRS = process.env.GUIONIZER_APPS_DIR
  ? [process.env.GUIONIZER_APPS_DIR]
  : ['/Applications', path.join(os.homedir(), 'Applications')];
const APP = 'Guionizer.app';
export const RUNNING_FILE = path.join(HOME, 'running.json');

const exists = (p) => fs.access(p).then(() => true, () => false);
// Súbelo al cambiar el lanzador o el Info.plist: así las apps ya creadas se rehacen
const LAUNCHER_REV = 2;
const q = (s) => `'${s.replaceAll("'", `'\\''`)}'`;

export async function findApps() {
  const found = [];
  for (const dir of APP_DIRS) if (await exists(path.join(dir, APP))) found.push(path.join(dir, APP));
  return found;
}

/** El programa corre desde una copia dentro de la app (la caché de npx no es para siempre) */
export const runningFromApp = () => PKG_ROOT.includes(`${APP}/Contents/Resources/app/`);

function script(node, entry) {
  return `#!/bin/zsh
# Abre Guionizer: arranca el servidor por detrás (o usa el que ya corre) y abre el navegador
NODE=${q(node)}
ENTRY=${q(entry)}
[ -x "$NODE" ] || NODE=""
for n in /opt/homebrew/bin/node /usr/local/bin/node; do [ -z "$NODE" ] && [ -x "$n" ] && NODE="$n"; done
[ -z "$NODE" ] && NODE="$(/bin/zsh -lic 'command -v node' 2>/dev/null | tail -1)"
if [ ! -x "$NODE" ]; then
  /usr/bin/osascript -e 'display alert "Guionizer necesita Node.js" message "Instálalo desde nodejs.org y vuelve a abrir Guionizer."'
  /usr/bin/open "https://nodejs.org/es/download"
  exit 1
fi
# Abierta desde Finder, macOS puede elegir Intel (Rosetta) con un Node universal: se fuerza el chip M
ARM=()
[ "$(/usr/sbin/sysctl -n hw.optional.arm64 2>/dev/null)" = 1 ] && ARM=(/usr/bin/arch -arm64)
mkdir -p "$HOME/.guionizer"
nohup "\${ARM[@]}" "$NODE" "$ENTRY" --app > "$HOME/.guionizer/guionizer.log" 2>&1 &
`;
}

function plist(version) {
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>CFBundleName</key><string>Guionizer</string>
  <key>CFBundleDisplayName</key><string>Guionizer</string>
  <key>CFBundleIdentifier</key><string>com.loopdex.guionizer</string>
  <key>CFBundleExecutable</key><string>guionizer</string>
  <key>CFBundleIconFile</key><string>Guionizer</string>
  <key>CFBundlePackageType</key><string>APPL</string>
  <key>CFBundleShortVersionString</key><string>${version}</string>
  <key>CFBundleVersion</key><string>${version}</string>
  <key>LSMinimumSystemVersion</key><string>13.0</string>
  <key>LSUIElement</key><true/>
  <key>LSArchitecturePriority</key><array><string>arm64</string></array>
</dict></plist>
`;
}

/**
 * Crea o actualiza la app. Devuelve su ruta y si es nueva; null si no se pudo (no es grave: npx sigue sirviendo).
 * Con npx copia el programa dentro de la app; instalado global o en desarrollo apunta al código en su lugar.
 */
export async function ensureApp(version) {
  if (process.env.GUIONIZER_HOME && !process.env.GUIONIZER_APPS_DIR) return null; // pruebas: no tocar Aplicaciones
  if (runningFromApp()) return null;
  const [current] = await findApps();
  const meta = JSON.stringify({ version, node: process.execPath, root: PKG_ROOT, rev: LAUNCHER_REV });
  if (current && (await fs.readFile(path.join(current, 'Contents/Resources/guionizer.json'), 'utf8').catch(() => '')) === meta) {
    return { path: current, created: false };
  }

  for (const dir of current ? [path.dirname(current)] : APP_DIRS) {
    const target = path.join(dir, APP);
    const tmp = `${target}.nuevo`;
    try {
      await fs.mkdir(dir, { recursive: true });
      await fs.rm(tmp, { recursive: true, force: true });
      const res = path.join(tmp, 'Contents/Resources');
      await fs.mkdir(path.join(tmp, 'Contents/MacOS'), { recursive: true });
      await fs.mkdir(res, { recursive: true });

      let entry = path.join(PKG_ROOT, 'bin/guionizer.js');
      const npx = PKG_ROOT.match(/^(.*[\\/]_npx[\\/][^\\/]+)[\\/]node_modules[\\/]guionizer$/);
      if (npx) {
        // -c clona en APFS: no ocupa espacio extra mientras la caché de npx exista
        await run('cp', ['-cR', npx[1], path.join(res, 'app')]);
        entry = path.join(target, 'Contents/Resources/app/node_modules/guionizer/bin/guionizer.js');
      }
      await fs.writeFile(path.join(tmp, 'Contents/Info.plist'), plist(version));
      await fs.writeFile(path.join(tmp, 'Contents/MacOS/guionizer'), script(process.execPath, entry), { mode: 0o755 });
      await fs.copyFile(path.join(PKG_ROOT, 'assets/Guionizer.icns'), path.join(res, 'Guionizer.icns'));
      await fs.writeFile(path.join(res, 'guionizer.json'), meta);

      await fs.rm(target, { recursive: true, force: true });
      await fs.rename(tmp, target);
      // Avisa a macOS para que el ícono aparezca ya en Launchpad y Spotlight
      await run('/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister', ['-f', target]).catch(() => {});
      return { path: target, created: !current };
    } catch {
      await fs.rm(tmp, { recursive: true, force: true }).catch(() => {});
    }
  }
  return null;
}

export async function removeApps() {
  for (const app of await findApps()) await fs.rm(app, { recursive: true, force: true });
}

/** Si ya hay un Guionizer abierto, devuelve su dirección */
export async function runningUrl() {
  try {
    const { pid, url } = JSON.parse(await fs.readFile(RUNNING_FILE, 'utf8'));
    process.kill(pid, 0);
    const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
    return res.ok ? url : null;
  } catch {
    return null;
  }
}
