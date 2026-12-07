import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { go, useApp } from '../App.jsx';
import { Giorno } from '../components/Giorno.jsx';
import { Button, Card, Panel, Badge, Blocks, Hint, Icon, IconButton, HeaderIcon } from '../components/ui.jsx';
import { mmss, plural } from '../format.js';

const QUEUE_LABEL = { done: 'listo', running: 'en curso', waiting: 'espera', error: 'falló', skipped: 'saltado' };
const QUEUE_TONE = { done: 'text-ok', running: 'text-primary', waiting: 'text-muted', error: 'text-err', skipped: 'text-muted' };

const STEPS = [
  ['download', 'Descargando el audio', 'Audio listo'],
  ['convert', 'Convirtiendo a WAV', 'Convertido a WAV'],
  ['transcribe', 'Transcribiendo con Whisper', 'Transcrito'],
  ['clean', 'Limpiando el texto', 'Texto limpio'],
];

function Ring({ value }) {
  const c = 2 * Math.PI * 84;
  return (
    <div className="relative size-[200px]">
      <svg viewBox="0 0 200 200" className="size-full" aria-hidden="true">
        <circle cx="100" cy="100" r="84" fill="none" stroke="var(--color-track)" strokeWidth="12" />
        <circle
          cx="100"
          cy="100"
          r="84"
          fill="none"
          stroke="var(--primary)"
          strokeWidth="12"
          strokeLinecap="round"
          strokeDasharray={`${(c * value) / 100} ${c}`}
          transform="rotate(-90 100 100)"
          style={{
            filter: 'drop-shadow(0 0 8px var(--primary-glow))',
            transition: 'stroke-dasharray .4s ease',
          }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5">
        <span className="font-seg text-[46px]" aria-hidden="true">
          {value}
        </span>
        <span className="font-mono text-[13px] text-muted">por ciento</span>
      </div>
    </div>
  );
}

function StepIcon({ state }) {
  if (state === 'done') {
    return (
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-ok/15 text-ok">
        <Icon name="check" size={14} strokeWidth={2} />
      </span>
    );
  }
  if (state === 'running') {
    return (
      <svg viewBox="0 0 32 32" className="size-8 shrink-0 [animation:spin_1s_linear_infinite]" aria-hidden="true">
        <circle cx="16" cy="16" r="12" fill="none" stroke="var(--primary-tint)" strokeWidth="3" />
        <path d="M16 4a12 12 0 0 1 12 12" fill="none" stroke="var(--primary)" strokeWidth="3" strokeLinecap="round" />
      </svg>
    );
  }
  return <span className="size-8 shrink-0 rounded-full border-2 border-dashed border-line-strong" />;
}

export default function Procesando({ id }) {
  const { notify } = useApp();
  const [steps, setSteps] = useState({});
  const [overall, setOverall] = useState(0);
  const [segments, setSegments] = useState([]);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState(null);
  const [gone, setGone] = useState(false);
  const previewEnd = useRef(null);
  const [queue, setQueue] = useState([]);
  const many = queue.length > 1;
  const loadQueue = () => api.get('/api/queue').then((q) => (setQueue(q), q));

  // Con varios links: al terminar uno (bien o mal) sigue el próximo; al final, al historial
  // Aviso de la Mac solo si estás en otra app o pestaña
  const tellMac = (text) => document.hidden && api.post('/api/notify', { text: text.slice(0, 200) }).catch(() => {});

  const next = async () => {
    const { id: running } = await api.get('/api/jobs/current');
    if (running) return go(`procesando/${running}`);
    const q = await loadQueue();
    const ok = q.filter((j) => j.state === 'done').length;
    const failed = q.filter((j) => j.state === 'error').length;
    const summary =
      failed ? `Listo: ${ok} de ${q.length}. ${plural(failed, 'no se pudo transcribir', 'no se pudieron transcribir')}.` : `Listo: ${plural(ok, 'transcripción', 'transcripciones')}`;
    notify(summary, failed > 0);
    tellMac(summary);
    go('historial');
  };

  useEffect(() => {
    // Primero la fila: así se sabe qué hacer al terminar, aunque el trabajo ya haya terminado
    let es;
    let dead = false;
    loadQueue().then(
      (q) => {
        if (dead) return;
        const batch = q.length > 1;
        es = api.events(id);
        es.onmessage = (m) => {
          const ev = JSON.parse(m.data);
          if (ev.type === 'step') {
            setSteps((s) => ({ ...s, [ev.step]: ev.progress }));
            setOverall(ev.overall);
            if (ev.detail?.duration) setDuration(ev.detail.duration);
          } else if (ev.type === 'segment') {
            setSegments((s) => [...s, ev]);
          } else if (ev.type === 'done') {
            es.close();
            if (batch) next();
            else {
              tellMac(`Tu guion está listo: ${ev.transcript.title}`);
              go(`resultado/${ev.transcript.id}`);
            }
          } else if (ev.type === 'error') {
            es.close();
            if (batch) {
              if (ev.code !== 'cancelled') notify(ev.message, true);
              next();
            } else if (ev.code === 'cancelled') go('');
            else {
              tellMac(`No se pudo transcribir: ${ev.message}`);
              setError(ev);
            }
          }
        };
        // Si el trabajo ya no existe (por ejemplo, el servidor se reinició) no hay nada que esperar
        es.onerror = () => {
          es.close();
          setGone(true);
        };
      },
      () => setGone(true),
    );
    return () => {
      dead = true;
      es?.close();
    };
  }, [id]);

  // Llaves: en Chrome nuevo scrollIntoView devuelve una promesa y un efecto solo puede devolver una función
  useEffect(() => {
    previewEnd.current?.scrollIntoView({ block: 'nearest' });
  }, [segments]);

  // Con fila, cancelar uno pasa al siguiente (lo hace el aviso de «cancelado»)
  const cancel = async (all = false) => {
    try {
      await api.del(all ? '/api/queue' : `/api/jobs/${id}`);
    } catch (e) {
      notify(e.message, true);
    }
    if (all || !many) go('');
  };
  const remove = (jobId) => api.del(`/api/jobs/${jobId}`).then(loadQueue, (e) => notify(e.message, true));

  if (error || gone) {
    const msg = error?.message ?? 'Esta transcripción ya no está en curso.';
    return (
      <Card className="flex flex-wrap items-center gap-8 p-8">
        <Giorno pose="error" width={190} />
        <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-4">
          <h1 className="m-0 text-2xl font-semibold">{error ? 'No se pudo transcribir' : 'No hay nada en curso'}</h1>
          <p className="m-0 text-base leading-relaxed text-muted">{msg}</p>
          <div className="flex flex-wrap gap-2.5">
            <Button variant="light" onClick={() => go('')}>
              Volver a intentar
            </Button>
            {error?.code === 'transcribe_failed' && <Button onClick={() => go('estado')}>Estado del sistema</Button>}
          </div>
        </div>
      </Card>
    );
  }

  const current = STEPS.findLast(([k]) => k in steps)?.[0] ?? 'download';
  const stepNumber = STEPS.findIndex(([k]) => k === current) + 1;
  const stateOf = (k) =>
    steps[k] === 100 && k !== current ? 'done' : k === current ? (steps[k] === 100 ? 'done' : 'running') : k in steps ? 'done' : 'pending';
  const heard = segments.at(-1)?.end ?? 0;

  return (
    <Card aria-label="Progreso de la transcripción" className="flex flex-col gap-5 p-5">
      <div className="flex flex-wrap items-center gap-4">
        <HeaderIcon>
          <Icon name="wave" size={24} strokeWidth={1.8} />
        </HeaderIcon>
        <div className="min-w-0 flex-[1_1_300px]">
          <h1 className="m-0 text-[22px] font-semibold">
            {many ? `Transcribiendo ${queue.findIndex((j) => j.id === id) + 1} de ${queue.length}` : 'Transcribiendo tu video'}
          </h1>
          <p className="m-0 mt-1 font-mono text-[13px] text-muted">{duration ? `${mmss(duration)} de audio` : 'Preparando…'}</p>
        </div>
        <Badge tone="primary">Paso {stepNumber} de 4</Badge>
      </div>

      <div className="flex flex-wrap gap-4">
        <Panel className="flex flex-[1_1_260px] flex-col items-center justify-center gap-3 p-6">
          <div role="progressbar" aria-valuenow={overall} aria-valuemin={0} aria-valuemax={100} aria-label="Progreso total">
            <Ring value={overall} />
          </div>
        </Panel>

        <Panel as="ol" className="m-0 flex flex-[2_1_420px] list-none flex-col gap-1 p-2">
          {STEPS.map(([k, running, done]) => {
            const st = stateOf(k);
            return (
              <li
                key={k}
                aria-current={st === 'running' ? 'step' : undefined}
                className={`flex flex-wrap items-center gap-3.5 rounded-[14px] px-3 py-3.5 ${st === 'running' ? 'bg-primary-soft' : ''}`}
              >
                <StepIcon state={st} />
                <span className={`flex-1 text-base ${st === 'pending' ? 'text-muted' : ''} ${st === 'running' ? 'font-medium' : ''}`}>
                  {st === 'done' ? done : running}
                </span>
                {st === 'running' && k === 'transcribe' && (
                  <>
                    <Blocks value={steps[k] ?? 0} />
                    {duration > 0 && (
                      <span className="whitespace-pre font-mono text-[13px]">
                        {mmss(heard)} / {mmss(duration)}
                      </span>
                    )}
                  </>
                )}
                {st === 'running' && k !== 'transcribe' && <span className="font-mono text-[13px] text-muted">{steps[k] ?? 0}%</span>}
                {st === 'done' && k === 'convert' && <span className="whitespace-pre font-mono text-[13px] text-muted">[ 16 kHz mono ]</span>}
                {st === 'pending' && <span className="whitespace-pre font-mono text-[13px] text-muted">[ pendiente ]</span>}
              </li>
            );
          })}
        </Panel>

        <Panel className="grid flex-[1_1_200px] place-items-center p-3">
          <Giorno
            pose={
              {
                download: 'descargando',
                convert: 'procesando',
                transcribe: 'transcribiendo',
                clean: 'limpiando',
              }[current]
            }
            width={170}
          />
        </Panel>
      </div>

      <Panel className="flex max-h-60 flex-col gap-2.5 overflow-y-auto px-5 py-4" aria-live="polite">
        <h2 className="m-0 text-sm font-semibold text-muted">Vista previa en vivo</h2>
        {segments.length === 0 && <p className="m-0 text-base text-muted">Las frases aparecen aquí en cuanto Whisper las escucha.</p>}
        {segments.map((s, i) => (
          <p key={i} className="m-0 text-base leading-relaxed">
            <span className="mr-2 font-mono text-[13px] text-muted">{mmss(s.start)}</span>
            {s.text}
            {i === segments.length - 1 && (
              <span
                className="ml-0.5 inline-block h-[18px] w-0.5 align-[-3px] [animation:caret_1s_steps(1)_infinite]"
                style={{ background: 'var(--primary)' }}
              />
            )}
          </p>
        ))}
        <span ref={previewEnd} />
      </Panel>

      {many && (
        <Panel as="section" aria-label="Fila" className="flex flex-col gap-1 px-3 py-3">
          <h2 className="m-0 px-2 pb-1 text-sm font-semibold text-muted">En fila</h2>
          <ol className="m-0 flex list-none flex-col p-0">
            {queue.map((j, i) => (
              <li key={j.id} className={`flex items-center gap-3 rounded-xl px-2 py-2 ${j.id === id ? 'bg-primary-soft' : ''}`}>
                <span className="w-6 text-right font-mono text-[13px] text-muted">{i + 1}</span>
                <span className={`w-20 font-mono text-xs ${QUEUE_TONE[j.state]}`}>{QUEUE_LABEL[j.state]}</span>
                {j.state === 'done' ? (
                  <a href={`#/resultado/${j.transcriptId}`} className="min-w-0 flex-1 truncate text-[15px] text-ink">
                    {j.title}
                  </a>
                ) : (
                  <span className="min-w-0 flex-1 truncate text-[15px] text-muted" title={j.message}>
                    {j.label.replace(/^https?:\/\/(www\.)?/, '')}
                  </span>
                )}
                {j.state === 'waiting' && (
                  <IconButton label="Quitar de la fila" className="size-8" onClick={() => remove(j.id)}>
                    <Icon name="close" size={14} />
                  </IconButton>
                )}
              </li>
            ))}
          </ol>
        </Panel>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <Hint>Whisper corre en tu Mac y usa la GPU del chip M.</Hint>
        <div className="flex gap-2.5">
          {many && <Button onClick={() => cancel(true)}>Cancelar todo</Button>}
          <Button onClick={() => cancel()}>{many ? 'Saltar este' : 'Cancelar'}</Button>
        </div>
      </div>
    </Card>
  );
}
