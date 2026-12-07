import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// GUIONIZER_HOME permite probar sin tocar la carpeta real del usuario
export const HOME = process.env.GUIONIZER_HOME || path.join(os.homedir(), '.guionizer');
export const BIN = path.join(HOME, 'bin');
export const MODELS = path.join(HOME, 'models');
export const TRANSCRIPTS = path.join(HOME, 'transcripts');
export const TMP = path.join(HOME, 'tmp');
export const CONFIG_FILE = path.join(HOME, 'config.json');
export const CATEGORIES_FILE = path.join(HOME, 'categories.json');
export const CACHE_FILE = path.join(HOME, 'cache.json');

export const PKG_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const UI_DIST = path.join(PKG_ROOT, 'ui', 'dist');

// Versión en carpeta (zip): la de un solo archivo se descomprime y macOS la revisa en cada arranque (~18 s)
export const YTDLP = {
  dir: path.join(BIN, 'yt-dlp-macos'),
  file: path.join(BIN, 'yt-dlp-macos', 'yt-dlp_macos'),
  url: (tag) => `https://github.com/yt-dlp/yt-dlp/releases/download/${tag}/yt-dlp_macos.zip`,
  sums: (tag) => `https://github.com/yt-dlp/yt-dlp/releases/download/${tag}/SHA2-256SUMS`,
  latestApi: 'https://api.github.com/repos/yt-dlp/yt-dlp/releases/latest',
};

// whisper-cli lo compilamos con scripts/build-whisper-macos.sh y lo publicamos en nuestro repo
export const WHISPER = {
  version: '1.9.6',
  file: path.join(BIN, 'whisper-cli'),
  url: process.env.GUIONIZER_WHISPER_URL
    || 'https://github.com/loopdex/guionizer/releases/download/whisper-v1.9.6/whisper-cli-macos-arm64',
  // shortcut: huella del binario compilado en local; reemplazar por la del binario que publique el CI
  sha256: '58a77feb4ba24665fa43530ecad9c3d41d78aef61e195025a5333ec4bad2b02d',
};

export const MODEL = {
  name: 'small',
  file: path.join(MODELS, 'ggml-small.bin'),
  url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small.bin',
  size: 487601967,
  sha256: '1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b',
};

export const DEFAULT_PORT = 4747;
