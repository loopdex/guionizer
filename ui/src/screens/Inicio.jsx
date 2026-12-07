import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { go, useApp } from '../App.jsx';
import { Giorno } from '../components/Giorno.jsx';
import { Card, Panel, Segmented, Icon, IconButton, Hint, Bracket } from '../components/ui.jsx';
import { mmss, when } from '../format.js';
import { CategorySelect } from './Historial.jsx';

const FORMATS = [['guion', 'Guion'], ['parrafos', 'Párrafos'], ['corrido', 'Texto corrido']];
const LAST_SENT = 'guionizer.lastSent';

// Un menú compacto con forma de botón: el <select> nativo va encima, invisible, para teclado y lectores de pantalla
function ChipSelect({ label, value, options, onChange }) {
  return (
    <label className="relative inline-flex h-11 items-center gap-2 rounded-full border border-line-strong px-4 text-[15px] font-medium hover:bg-raised">
      <span className="text-muted">{label}</span>
      <span>{options.find(([v]) => v === value)?.[1]}</span>
      <Icon name="chevron" size={12} />
      <select value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        {options.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
      </select>
    </label>
  );
}

const ACCEPT = '.mp4,.mov,.m4v,.webm,.mkv,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac';
const ACCEPT_RE = /\.(mp4|mov|m4v|webm|mkv|mp3|m4a|aac|wav|ogg|opus|flac)$/i;

export function CategoryBadge({ category }) {
  if (!category) return <span className="rounded-full bg-line px-2.5 py-1 text-xs font-medium text-muted">Sin categoría</span>;
  return (
    <span
      className="rounded-full px-2.5 py-1 text-xs font-medium"
      style={{ color: category.color, background: `color-mix(in srgb, ${category.color} 15%, transparent)` }}
    >
      {category.name}
    </span>
  );
}

export default function Inicio() {
  const { notify, categories, config, updateConfig } = useApp();
  const [categoryId, setCategoryId] = useState(null);
  const input = useRef(null);
  const [url, setUrl] = useState('');
  const [file, setFile] = useState(null);
  // Siempre arranca en español; el inglés se elige a mano en cada transcripción
  const [lang, setLang] = useState('es');
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [recent, setRecent] = useState(null);
  const fileInput = useRef(null);

  useEffect(() => {
    // Si ya hay una transcripción corriendo (por ejemplo, tras recargar), vuelve a ella
    api.get('/api/jobs/current').then(({ id }) => id && go(`procesando/${id}`));
    api.get('/api/transcripts').then((l) => setRecent(l.slice(0, 3)));
    // Si ya diste permiso para leer lo copiado y es un link nuevo, aparece puesto
    navigator.permissions
      ?.query({ name: 'clipboard-read' })
      .then((p) => p.state === 'granted' && navigator.clipboard.readText())
      .then((t) => t && /https?:\/\//.test(t) && t.trim() !== sessionStorage.getItem(LAST_SENT) && setUrl((u) => u || t.trim()))
      .catch(() => {});
  }, []);

  // ⌘V en cualquier parte de la pantalla pega el link en la barra
  useEffect(() => {
    const onPaste = (e) => {
      if (e.target.closest?.('input, textarea, select')) return;
      const t = e.clipboardData?.getData('text')?.trim();
      if (!t) return;
      e.preventDefault();
      setFile(null);
      setUrl(t);
      input.current?.focus();
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, []);

  const pasteNow = async () => {
    try {
      const t = (await navigator.clipboard.readText()).trim();
      if (!t) return notify('No hay nada copiado.', true);
      setFile(null);
      setUrl(t);
      input.current?.focus();
    } catch {
      notify('Tu navegador no dejó leer lo copiado. Pega con ⌘V.', true);
    }
  };

  const pickFile = (f) => {
    if (!f) return;
    if (!ACCEPT_RE.test(f.name)) return notify('Ese tipo de archivo no se puede transcribir. Usa MP4, MOV, MP3 o WAV.', true);
    setFile(f);
    setUrl('');
  };

  const submit = async (e) => {
    e?.preventDefault();
    if (busy || (!file && !url.trim())) return;
    setBusy(true);
    try {
      // Si ya hay algo transcribiéndose, lo nuevo queda en fila y se muestra lo que corre
      const qs = new URLSearchParams({ lang, ...(categoryId && { category: categoryId }) });
      const { current } = file ? await api.upload(file, qs) : await api.post(`/api/jobs?${qs}`, { urls: links.length ? links : [url.trim()] });
      if (!file) sessionStorage.setItem(LAST_SENT, url.trim());
      go(`procesando/${current}`);
    } catch (err) {
      notify(err.message, true);
      setBusy(false);
    }
  };

  // Varios links pegados juntos: el campo de una línea quita los saltos, así que se cortan donde empieza cada «http»
  const links = url.match(/https?:\/\/.+?(?=https?:\/\/|\s|$)/g) ?? [];
  const ready = Boolean(file || url.trim());
  const catById = Object.fromEntries(categories.map((c) => [c.id, c]));

  return (
    <>
      <section className="flex flex-wrap items-center gap-x-12 gap-y-8">
        <div className="flex min-w-0 flex-[999_1_520px] flex-col gap-4">
          <h1 className="m-0 text-[clamp(40px,6vw,60px)] font-bold leading-[1.05] tracking-[-0.03em]">
            Del Reel al <span className="text-primary">guion</span>
            <br />
            en segundos
          </h1>
          <p className="m-0 max-w-[520px] text-lg leading-relaxed text-muted">
            Pega el link de un Reel, TikTok o Short, o arrastra un video. Se transcribe en tu computadora y recibes el guion limpio, listo para copiar.
          </p>
        </div>
        <div className="flex flex-[1_1_220px] justify-center">
          <Giorno pose="bienvenida" width={230} />
        </div>
      </section>

      <Card aria-label="Transcribir" className="p-3">
        <form
          onSubmit={submit}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget) && setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            pickFile(e.dataTransfer.files[0]);
          }}
          className={`flex flex-col gap-4 rounded-[22px] border border-dashed bg-panel px-5 pb-3.5 pt-5 transition-colors ${dragging ? 'border-primary bg-primary-soft' : 'border-line-strong focus-within:border-muted'}`}
        >
          {file && (
            <div className="flex flex-wrap gap-2">
              <span className="inline-flex items-center gap-2 rounded-full bg-raised py-1.5 pl-3 pr-1.5 text-sm">
                <span className="size-2 rounded-full bg-primary" />
                {file.name}
                <span className="font-mono text-xs text-muted">{(file.size / 1024 ** 2).toFixed(1)} MB</span>
                <IconButton label="Quitar archivo" className="size-6" onClick={() => setFile(null)}>
                  <Icon name="close" size={12} strokeWidth={1.8} />
                </IconButton>
              </span>
            </div>
          )}
          <label className="flex items-center text-xl">
            <span className="sr-only">Link del Reel</span>
            <input
              ref={input}
              type="text"
              inputMode="url"
              value={url}
              disabled={Boolean(file)}
              onChange={(e) => setUrl(e.target.value)}
              placeholder={dragging ? 'Suelta el video aquí' : file ? 'Listo para transcribir el archivo' : 'Pega el link del Reel, TikTok o Short… o arrastra un video aquí'}
              className="min-w-0 flex-1 border-0 bg-transparent py-2 text-ink caret-primary outline-none placeholder:text-muted focus-visible:outline-none"
              autoFocus
            />
          </label>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Adjuntar video o audio"
                onClick={() => fileInput.current.click()}
                className="grid size-11 cursor-pointer place-items-center rounded-full border border-line-strong text-ink transition-colors hover:bg-raised"
              >
                <Icon name="plus" size={18} strokeWidth={1.8} />
              </button>
              <input ref={fileInput} type="file" accept={ACCEPT} hidden onChange={(e) => pickFile(e.target.files[0])} />
              <button
                type="button"
                onClick={pasteNow}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border border-line-strong px-4 text-[15px] font-medium text-ink transition-colors hover:bg-raised"
              >
                <Icon name="copy" size={15} />
                Pegar
              </button>
              <span className="text-[13px] text-muted">MP4, MOV, MP3 o WAV</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Segmented label="Idioma del Reel" options={[['es', 'Español'], ['en', 'Inglés']]} value={lang} onChange={setLang} />
              <button
                type="submit"
                aria-label="Transcribir"
                disabled={!ready || busy}
                className="grid size-[52px] cursor-pointer place-items-center rounded-full bg-primary text-on-primary transition-[filter,opacity] hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
                style={{ boxShadow: ready ? '0 0 24px var(--primary-glow)' : 'none' }}
              >
                {busy ? <span className="size-5 rounded-full border-2 border-current border-t-transparent [animation:spin_1s_linear_infinite]" /> : <Icon name="arrowUp" size={20} strokeWidth={2} />}
              </button>
            </div>
          </div>
        </form>
        <div className="mx-1 mt-3 flex flex-wrap items-center gap-2.5">
          {/* Los ajustes llegan un instante después que la pantalla */}
          {config && <ChipSelect label="Formato" value={config.cleaning.format} options={FORMATS} onChange={(format) => updateConfig({ cleaning: { format } }).catch((e) => notify(e.message, true))} />}
          <CategorySelect prefix="Guardar en" label="Guardar en" value={categoryId} onChange={setCategoryId} />
          <span className="ml-auto whitespace-nowrap font-mono text-xs text-muted">⌘V pega · ↩ transcribe</span>
        </div>
        <div className="mx-2 mb-1 mt-3">
          <Hint>
            {links.length > 1
              ? `${links.length} links: se transcriben uno tras otro. Puedes hacer otra cosa mientras.`
              : 'Todo corre en tu computadora. El audio no se sube a ningún servidor. Puedes pegar varios links a la vez.'}
          </Hint>
        </div>
      </Card>

      {recent?.length > 0 && (
        <section aria-labelledby="recientes" className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <h2 id="recientes" className="m-0 text-base font-semibold">Recientes</h2>
            <a href="#/historial" className="text-sm text-muted hover:text-ink">Ver historial</a>
          </div>
          <Panel className="border border-line !bg-card p-1.5">
            {recent.map((t) => (
              <a key={t.id} href={`#/resultado/${t.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl px-4 py-3.5 text-ink no-underline transition-colors hover:bg-raised">
                <span className="min-w-0 flex-[1_1_280px] truncate text-[15px] font-medium">{t.title}</span>
                <CategoryBadge category={catById[t.categoryId]} />
                <Bracket value={mmss(t.duration)} />
                <span className="w-[84px] whitespace-nowrap text-right text-[13px] text-muted">{when(t.createdAt)}</span>
              </a>
            ))}
          </Panel>
        </section>
      )}
    </>
  );
}
