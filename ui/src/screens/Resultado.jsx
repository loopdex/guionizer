import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { go, useApp } from '../App.jsx';
import { Giorno } from '../components/Giorno.jsx';
import { Button, Card, Panel, Segmented, Hint, Icon, IconButton, HeaderIcon } from '../components/ui.jsx';
import { account, HOOK_GOAL, hookTone, mmss, plural, readingSec, SOURCES, when } from '../format.js';
import { CategorySelect } from './Historial.jsx';

function Stat({ label, value, accent }) {
  return (
    <Panel className="flex flex-[1_1_150px] flex-col gap-2.5 px-[18px] py-4">
      <span className="whitespace-pre font-mono text-xs text-muted">[ {label} ]</span>
      <span className={`font-seg text-[32px] ${accent ? 'text-primary' : ''}`}>{value}</span>
    </Panel>
  );
}

// El guion se guarda como texto plano; los encabezados en su propia línea separan las partes
const HEAD = /^(GANCHO|DESARROLLO|CIERRE|CTA)$/m;
// Tamaños de letra del guion (A− / A+); se recuerda en este navegador
const SIZES = [15, 17, 19, 22, 26];
const SIZE_KEY = 'guionizer.textSize';
const PART_NAME = { GANCHO: 'Gancho', DESARROLLO: 'Desarrollo', CIERRE: 'Cierre', CTA: 'CTA' };
const toParts = (text) => {
  const bits = text.split(new RegExp(HEAD.source, 'gm'));
  if (bits.length === 1) return [{ label: null, body: text }];
  // Sin recortar espacios: lo que escribes al final de un párrafo no debe desaparecer
  const parts = [];
  for (let i = 1; i < bits.length; i += 2) parts.push({ label: bits[i], body: bits[i + 1].replace(/^\n/, '').replace(/\n\n$/, '') });
  return parts;
};
const fromParts = (parts) => parts.map((p) => (p.label ? `${p.label}\n${p.body}` : p.body)).join('\n\n');

function Grow({ value, onChange, onBlur, label, size }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 'px';
  }, [value, size]);
  return (
    <label className="block">
      <span className="sr-only">{label}</span>
      <textarea
        ref={ref}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={onBlur}
        spellCheck
        rows={1}
        style={{ fontSize: size }}
        className="block w-full resize-none overflow-hidden border-0 bg-transparent p-0 leading-[1.65] text-ink outline-none"
      />
    </label>
  );
}

export default function Resultado({ id }) {
  const { notify } = useApp();
  const [t, setT] = useState(null);
  const [view, setView] = useState('guion');
  const [text, setText] = useState('');
  const [title, setTitle] = useState('');
  const [sizeAt, setSizeAt] = useState(() => Math.min(SIZES.length - 1, Math.max(0, Number(localStorage.getItem(SIZE_KEY) ?? 1) || 0)));
  const zoom = (d) => {
    const n = Math.min(SIZES.length - 1, Math.max(0, sizeAt + d));
    localStorage.setItem(SIZE_KEY, n);
    setSizeAt(n);
  };

  useEffect(() => {
    api.get(`/api/transcripts/${id}`).then(
      (data) => {
        setT(data);
        setText(data.text);
        setTitle(data.title);
      },
      () => setT(false),
    );
  }, [id]);

  // ⌘⇧C copia todo el guion; Esc sale de lo que editas o vuelve atrás
  useEffect(() => {
    const onKey = (e) => {
      if (e.defaultPrevented || document.querySelector('dialog[open]')) return;
      if (e.metaKey && e.shiftKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        navigator.clipboard.writeText(text).then(() => notify('Guion copiado'));
      } else if (e.key === 'Escape') {
        if (document.activeElement?.matches('input, textarea')) document.activeElement.blur();
        else if (history.length > 1) history.back();
        else go('');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [text]);

  if (t === null) return null;
  if (t === false) {
    return (
      <Card className="flex flex-wrap items-center gap-8 p-8">
        <Giorno pose="vacio" width={200} />
        <div className="flex flex-col gap-4">
          <h1 className="m-0 text-2xl font-semibold">Esta transcripción ya no existe</h1>
          <Button variant="light" onClick={() => go('historial')}>Ir al historial</Button>
        </div>
      </Card>
    );
  }

  const save = async (patch) => {
    try {
      setT(await api.patch(`/api/transcripts/${id}`, patch));
    } catch (e) {
      notify(e.message, true);
    }
  };

  const copy = async (value = text, what = 'Guion') => {
    await navigator.clipboard.writeText(value);
    notify(`${what} copiado`);
  };


  const exportTxt = async () => {
    try {
      if (text !== t.text) await save({ text });
      const { file } = await api.post(`/api/transcripts/${id}/export`);
      notify(`Guardado en ${file.replace(/^\/Users\/[^/]+/, '~')}`);
    } catch (e) {
      notify(e.message, true);
    }
  };

  const source = t.source?.type === 'file' ? t.source.name : t.source?.url?.replace(/^https?:\/\/(www\.)?/, '');

  return (
    <>
      <Card aria-label="Guion listo" className="flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-center gap-4">
          <HeaderIcon tone="ok"><Icon name="doc" size={24} strokeWidth={1.6} /></HeaderIcon>
          <div className="min-w-0 flex-[1_1_300px]">
            <label>
              <span className="sr-only">Título</span>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={() => title.trim() && title !== t.title && save({ title })}
                onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                className="w-full rounded-lg border-0 bg-transparent p-0 text-[22px] font-semibold text-ink outline-none focus-visible:outline-2 focus-visible:outline-offset-4"
              />
            </label>
            <p className="m-0 mt-1 truncate font-mono text-[13px] text-muted">
              {SOURCES[t.source?.type] ?? 'Origen'} · {account(t) && `${account(t)} · `}{source} · {when(t.createdAt)}
            </p>
          </div>
          <div className="flex items-center gap-1 rounded-full border border-line p-1" role="group" aria-label="Tamaño de letra">
            <IconButton label="Letra más chica" className="size-8 text-[13px] font-semibold disabled:opacity-30" disabled={sizeAt === 0} onClick={() => zoom(-1)}>A−</IconButton>
            <IconButton label="Letra más grande" className="size-8 text-[17px] font-semibold disabled:opacity-30" disabled={sizeAt === SIZES.length - 1} onClick={() => zoom(1)}>A+</IconButton>
          </div>
          <Segmented label="Vista" options={[['guion', 'Guion'], ['tiempos', 'Con tiempos']]} value={view} onChange={setView} />
        </div>

        <div className="flex flex-wrap gap-3">
          <Stat label="DURACIÓN" value={mmss(t.duration)} />
          <Stat label="PALABRAS" value={t.words} />
          <Stat label="LECTURA" value={mmss(readingSec(t.words))} />
          {t.duration > 0 && <Stat label="PAL/MIN" value={Math.round(t.words / (t.duration / 60))} />}
          <Stat label="MULETILLAS" value={t.removedFillers} accent />
          <Panel className="grid flex-[0_0_120px] place-items-center p-1">
            <Giorno pose="listo" width={96} />
          </Panel>
        </div>

        <Panel className="px-7 py-6">
          {view === 'guion' ? (
            <div className="flex flex-col gap-6">
              {toParts(text).map((part, i, parts) => (
                <section key={part.label ?? i} aria-label={part.label ?? 'Guion'} className="flex flex-col gap-2.5">
                  {part.label && (
                    <div className="flex items-center gap-3">
                      <span className="whitespace-pre font-mono text-xs font-medium tracking-[0.08em] text-primary">[ {part.label} ]</span>
                      {part.label === 'GANCHO' && t.hookSec !== null && (
                        <span className={`font-mono text-xs ${hookTone(t.hookSec)}`}>
                          {t.hookSec} s {t.hookSec <= HOOK_GOAL ? '· atrapa rápido' : `· más de ${HOOK_GOAL} s`}
                        </span>
                      )}
                      <IconButton label={`Copiar ${PART_NAME[part.label]}`} className="-my-2 ml-auto size-8" onClick={() => copy(part.body.trim(), PART_NAME[part.label])}>
                        <Icon name="copy" size={14} />
                      </IconButton>
                    </div>
                  )}
                  <Grow
                    label={part.label ? `${part.label} (puedes editarlo)` : 'Guion (puedes editarlo)'}
                    size={SIZES[sizeAt]}
                    value={part.body}
                    onChange={(body) => setText(fromParts(parts.map((p, j) => (j === i ? { ...p, body } : p))))}
                    onBlur={() => text !== t.text && save({ text })}
                  />
                </section>
              ))}
            </div>
          ) : (
            <ol className="m-0 flex list-none flex-col gap-3 p-0">
              {(t.segments ?? []).map((s, i) => (
                <li key={i} className="flex gap-4 leading-relaxed" style={{ fontSize: SIZES[sizeAt] }}>
                  <span className="shrink-0 pt-0.5 font-mono text-[13px] text-muted">{mmss(s.start)}</span>
                  <span>{s.text}</span>
                </li>
              ))}
            </ol>
          )}
        </Panel>

        <div className="flex flex-wrap items-center justify-between gap-3 px-1">
          <div className="flex-[1_1_300px]">
            <Hint>
              {t.lang === 'en'
                ? 'En inglés solo se quitan repeticiones y se arman los párrafos.'
                : `Se quitaron ${plural(t.removedFillers, 'muletilla', 'muletillas')} y ${plural(t.removedRepeats, 'repetición', 'repeticiones')}. Puedes editar el texto aquí mismo.`}
            </Hint>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <CategorySelect value={t.categoryId} onChange={(categoryId) => save({ categoryId })} />
            <span className="font-mono text-xs text-muted">⌘⇧C copia · Esc vuelve</span>
            <Button onClick={() => copy()}><Icon name="copy" />Copiar</Button>
            <Button variant="light" onClick={exportTxt}><Icon name="download" />Descargar .txt</Button>
          </div>
        </div>
      </Card>

      <div className="flex justify-center">
        <a href="#/" className="flex items-center gap-2 text-[15px] text-muted no-underline hover:text-ink">
          <Icon name="plus" size={14} strokeWidth={1.8} />
          Transcribir otro Reel
        </a>
      </div>
    </>
  );
}
