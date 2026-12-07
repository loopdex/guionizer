// Recorrido de un Reel: descargar → convertir → transcribir → limpiar → guardar.
import fs from 'node:fs/promises';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { randomUUID } from 'node:crypto';
import { TMP, WHISPER, MODEL } from '../paths.js';
import { ytdlpPath, ffmpegPath } from '../doctor/index.js';
import { clean, spoken } from '../cleaner/index.js';
import { getConfig, saveTranscript } from '../store/index.js';
import { browsers } from '../system.js';

// Peso de cada paso en la barra general
const STEPS = { download: [0, 15], convert: [15, 20], transcribe: [20, 95], clean: [95, 100] };

export class JobError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code;
  }
}

function sourceOf(url) {
  const host = new URL(url).hostname.replace(/^www\./, '');
  if (host.endsWith('instagram.com')) return 'instagram';
  if (host.endsWith('tiktok.com')) return 'tiktok';
  if (host.endsWith('youtube.com') || host === 'youtu.be') return 'youtube';
  return 'web';
}

// Dónde trae cada sitio el @usuario de quien publicó (los otros campos son el nombre visible)
const AUTHOR = { instagram: '%(channel,uploader)s', tiktok: '%(uploader,channel)s', youtube: '%(uploader_id,channel)s' };

export function parseUrl(input) {
  let url;
  try {
    url = new URL(String(input).trim());
  } catch {
    throw new JobError('Eso no parece un link. Copia el link del video y pégalo aquí.', 'bad_url');
  }
  if (!['http:', 'https:'].includes(url.protocol)) throw new JobError('El link debe empezar con https://', 'bad_url');
  return url.toString();
}

function hhmmssToSec(s) {
  const [h, m, rest] = s.split(':');
  return Number(h) * 3600 + Number(m) * 60 + Number(rest);
}

/** Un trabajo emite eventos 'event' y guarda la lista para quien se conecte tarde. */
export class Job extends EventEmitter {
  constructor({ url, file, fileName, lang, categoryId = null }) {
    super();
    this.id = randomUUID();
    this.url = url;
    this.file = file;
    this.fileName = fileName;
    this.lang = lang === 'en' ? 'en' : 'es';
    this.categoryId = categoryId;
    this.dir = path.join(TMP, this.id);
    this.events = [];
    this.child = null;
    this.cancelled = false;
    this.finished = false;
  }

  emitEvent(ev) {
    this.events.push(ev);
    this.emit('event', ev);
  }

  step(step, progress, detail) {
    const [a, b] = STEPS[step];
    this.emitEvent({ type: 'step', step, progress, overall: Math.round(a + ((b - a) * progress) / 100), detail });
  }

  cancel() {
    this.cancelled = true;
    this.child?.kill('SIGTERM');
  }

  // Corre un proceso y entrega cada línea de stdout y stderr
  exec(cmd, args, onLine) {
    return new Promise((resolve, reject) => {
      if (this.cancelled) return reject(new JobError('Cancelado', 'cancelled'));
      const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
      this.child = child;
      let stderr = '';
      const feed = (stream, isErr) => {
        let buf = '';
        stream.setEncoding('utf8');
        stream.on('data', (chunk) => {
          if (isErr) stderr = (stderr + chunk).slice(-4000);
          buf += chunk;
          const lines = buf.split(/\r|\n/);
          buf = lines.pop();
          for (const l of lines) if (l.trim()) onLine?.(l, isErr);
        });
      };
      feed(child.stdout, false);
      feed(child.stderr, true);
      child.on('error', (e) => reject(new JobError(`No se pudo ejecutar ${path.basename(cmd)}: ${e.message}`, 'tool_missing')));
      child.on('close', (code) => {
        this.child = null;
        if (this.cancelled) return reject(new JobError('Cancelado', 'cancelled'));
        if (code === 0) resolve(stderr);
        else reject(Object.assign(new Error(stderr), { exitCode: code }));
      });
    });
  }

  async author() {
    const a = (await fs.readFile(path.join(this.dir, 'author.txt'), 'utf8').catch(() => '')).trim().split('\n')[0];
    return a && a !== 'NA' ? a.slice(0, 80) : null;
  }

  async downloadAudio() {
    const cfg = await getConfig();
    const ytdlp = await ytdlpPath();
    const base = ['-f', 'ba/b', '--no-playlist', '--newline', '--no-part', '--print-to-file', AUTHOR[sourceOf(this.url)] ?? '%(uploader,channel)s', path.join(this.dir, 'author.txt'), '-o', path.join(this.dir, 'audio.%(ext)s'), this.url];
    const onLine = (l) => {
      const m = l.match(/\[download\]\s+([\d.]+)%/);
      if (m) this.step('download', Math.min(100, Number(m[1])));
    };
    try {
      await this.exec(ytdlp, base, onLine);
    } catch (e) {
      if (e instanceof JobError) throw e;
      // Instagram a veces pide sesión: reintenta con las cookies del navegador elegido
      const needsLogin = /login|log in|cookies|rate.?limit|private|not available/i.test(e.message);
      // Automático: el navegador principal de la Mac y luego los demás instalados, hasta que uno tenga la sesión
      const tries =
        cfg.browser === 'none' ? [] : cfg.browser === 'auto' ? await browsers() : [{ name: cfg.browser[0].toUpperCase() + cfg.browser.slice(1), spec: cfg.browser }];
      if (needsLogin && tries.length) {
        let ok = false;
        for (const b of tries) {
          this.step('download', 0, `Usando tu sesión de ${b.name}`);
          try {
            await this.exec(ytdlp, ['--cookies-from-browser', b.spec, ...base], onLine);
            ok = true;
            break;
          } catch (e2) {
            if (e2 instanceof JobError) throw e2;
          }
        }
        if (!ok) throw new JobError('No se pudo descargar el video, ni con la sesión de tus navegadores. Descárgalo y arrástralo aquí.', 'download_failed');
      } else {
        throw new JobError('No se pudo descargar el video. Revisa el link o descárgalo y arrástralo aquí.', 'download_failed');
      }
    }
    const f = (await fs.readdir(this.dir)).find((n) => n.startsWith('audio.'));
    if (!f) throw new JobError('La descarga no dejó ningún archivo de audio.', 'download_failed');
    return path.join(this.dir, f);
  }

  async convert(input) {
    const out = path.join(this.dir, 'audio16k.wav');
    let duration = 0;
    await this.exec(ffmpegPath, ['-hide_banner', '-y', '-i', input, '-vn', '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', out], (l) => {
      const d = l.match(/Duration: (\d+:\d+:[\d.]+)/);
      if (d) duration = hhmmssToSec(d[1]);
      const t = l.match(/time=(\d+:\d+:[\d.]+)/);
      if (t && duration) this.step('convert', Math.min(100, Math.round((hhmmssToSec(t[1]) / duration) * 100)));
    }).catch((e) => {
      if (e instanceof JobError) throw e;
      throw new JobError('No se pudo leer el audio de ese archivo. Prueba con MP4, MOV, MP3 o WAV.', 'convert_failed');
    });
    return { wav: out, duration };
  }

  /** Silencios de 0.6 s o más, medidos contra el volumen promedio (un Reel editado casi no tiene) */
  async silences(wav) {
    const ff = (af, onLine) => this.exec(ffmpegPath, ['-hide_banner', '-nostats', '-i', wav, '-af', af, '-f', 'null', '-'], onLine);
    try {
      let mean = null;
      await ff('volumedetect', (l) => {
        const m = l.match(/mean_volume: (-?[\d.]+) dB/);
        if (m) mean = Number(m[1]);
      });
      if (mean === null) return [];
      const out = [];
      await ff(`silencedetect=noise=${mean - 12}dB:d=0.6`, (l) => {
        const s = l.match(/silence_start: (-?[\d.]+)/);
        if (s) out.push({ start: Number(s[1]), end: Infinity });
        const e = l.match(/silence_end: ([\d.]+)/);
        if (e && out.length) out.at(-1).end = Number(e[1]);
      });
      return out;
    } catch (e) {
      if (e instanceof JobError) throw e; // cancelado
      return []; // sin pausas no pasa nada
    }
  }

  async transcribe(wav) {
    const outBase = path.join(this.dir, 'whisper');
    const args = ['-m', MODEL.file, '-f', wav, '-l', this.lang, '-oj', '-of', outBase, '-pp'];
    await this.exec(WHISPER.file, args, (l, isErr) => {
      const p = l.match(/progress\s*=\s*(\d+)%/);
      if (p) return this.step('transcribe', Number(p[1]));
      const s = !isErr && l.match(/^\[(\d+:\d+:[\d.]+) --> (\d+:\d+:[\d.]+)\]\s*(.*)$/);
      if (s && s[3].trim()) this.emitEvent({ type: 'segment', start: hhmmssToSec(s[1]), end: hhmmssToSec(s[2]), text: s[3].trim() });
    }).catch((e) => {
      if (e instanceof JobError) throw e;
      throw new JobError('Whisper no pudo transcribir el audio. Abre Estado del sistema para revisarlo.', 'transcribe_failed');
    });
    const json = JSON.parse(await fs.readFile(outBase + '.json', 'utf8'));
    return json.transcription.map((s) => ({
      start: s.offsets.from / 1000,
      end: s.offsets.to / 1000,
      text: s.text.trim(),
    }));
  }

  async run() {
    try {
      await fs.mkdir(this.dir, { recursive: true });
      let input = this.file;
      if (this.url) {
        this.step('download', 0);
        input = await this.downloadAudio();
      }
      this.step('download', 100);

      this.step('convert', 0);
      const { wav, duration } = await this.convert(input);
      this.step('convert', 100, { duration: Math.round(duration) });

      this.step('transcribe', 0);
      const segments = await this.transcribe(wav);
      this.step('transcribe', 100);

      this.step('clean', 0);
      const cfg = await getConfig();
      // Una pausa se marca al final de una frase si hay silencio a menos de 1 s de su final
      const quiet = await this.silences(wav);
      const raw = segments
        .map((s, i) => {
          const pause = i < segments.length - 1 && /[.!?…]$/.test(s.text.trim()) && quiet.some((z) => z.start < s.end + 1 && z.end > s.end - 1);
          return pause ? `${s.text} [Pausa]` : s.text;
        })
        .join(' ');
      const result = clean(raw, { lang: this.lang, ...cfg.cleaning });
      // Solo música (recetas, bailes): no hay nada que transcribir
      if (!spoken(result.text)) throw new JobError('No se escuchó voz: el video parece tener solo música.', 'no_speech');
      const sentences = spoken(result.text).split(/(?<=[.!?…])\s+/);
      const first = sentences.find((x) => x.split(/\s+/).length >= 4) ?? sentences[0];
      // Corta en un espacio para no partir palabras
      const title = first.length <= 80 ? first : first.slice(0, first.lastIndexOf(' ', 79)).replace(/[,;:]$/, '') + '…';
      const transcript = await saveTranscript({
        title,
        categoryId: this.categoryId,
        text: result.text,
        segments,
        lang: this.lang,
        source: this.url ? { type: sourceOf(this.url), url: this.url, author: await this.author() } : { type: 'file', name: this.fileName },
        duration: Math.round(duration || segments.at(-1)?.end || 0),
        words: result.words,
        removedFillers: result.removedFillers,
        removedRepeats: result.removedRepeats,
      });
      this.step('clean', 100);
      this.emitEvent({ type: 'done', transcript });
    } catch (e) {
      const err = e instanceof JobError ? e : new JobError('Algo salió mal. Inténtalo de nuevo.', 'unknown');
      if (!(e instanceof JobError)) console.error(e);
      this.emitEvent({ type: 'error', code: err.code, message: err.message });
    } finally {
      this.finished = true;
      // El audio temporal (y el archivo subido) se borra siempre
      await fs.rm(this.dir, { recursive: true, force: true });
      if (this.file) await fs.rm(this.file, { force: true });
      this.emit('end');
    }
  }
}
