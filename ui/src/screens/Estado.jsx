import { useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../App.jsx';
import { Button, Badge, Hint, Icon } from '../components/ui.jsx';

const LABEL = { ok: 'OK', warn: 'Aviso', missing: 'Falta', error: 'Error' };
const TONE = { ok: 'ok', warn: 'warn', missing: 'err', error: 'err' };

function Stat({ label, value, color = 'var(--color-ink)' }) {
  return (
    <span className="whitespace-pre font-mono text-[15px] text-muted">
      [  {label}: <b className="font-medium" style={{ color }}>{value}</b>  ]
    </span>
  );
}

export default function Estado() {
  const { tools, setTools, refreshTools, notify } = useApp();
  const [busy, setBusy] = useState(null);
  const [checkedAt, setCheckedAt] = useState(() => new Date());

  const recheck = async () => {
    setBusy('check');
    await refreshTools();
    setCheckedAt(new Date());
    setBusy(null);
  };

  const repair = async () => {
    setBusy('repair');
    try {
      setTools(await api.post('/api/system/repair'));
      setCheckedAt(new Date());
      notify('Revisión y reparación terminadas');
    } catch (e) {
      notify(e.message, true);
    }
    setBusy(null);
  };

  const list = tools ?? [];
  const count = (s) => list.filter((t) => s.includes(t.status)).length;
  const bad = count(['error', 'missing']);

  return (
    <section aria-label="Estado del sistema" className="flex flex-col gap-7 rounded-lg border border-line bg-panel p-7">
      <div aria-hidden="true" className="flex items-center justify-between font-mono text-lg text-muted">
        <span>[</span>
        <span className="flex gap-1.5 overflow-hidden">
          {Array.from({ length: 28 }, (_, i) => (
            <span key={i} className="size-3.5 shrink-0" style={{ background: i % 4 ? 'var(--color-track)' : 'var(--color-line-strong)', opacity: i % 3 ? 1 : 0.4 }} />
          ))}
        </span>
        <span>]</span>
      </div>

      <div className="flex flex-wrap justify-between gap-6">
        <h1 className="m-0 font-mono text-[44px] font-medium leading-[1.05] tracking-[0.02em]">
          ESTADO DEL
          <br />
          SISTEMA
        </h1>
        <div className="flex flex-col items-end gap-2.5">
          <Stat label="Herramientas" value={list.length || '…'} />
          <Stat label="OK" value={count(['ok'])} />
          <Stat label="Avisos" value={count(['warn'])} color="var(--color-warn)" />
          <Stat label="Errores" value={bad} color="var(--color-err)" />
        </div>
      </div>

      <div className="rounded border border-line">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <h2 className="m-0 font-mono text-lg font-medium">HERRAMIENTAS</h2>
          <span className="font-mono text-[13px] text-muted">
            guionizer doctor · {checkedAt.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
        <div className="flex flex-col gap-0.5 p-2">
          {!tools && <p className="m-0 px-4 py-3.5 font-mono text-sm text-muted">Revisando…</p>}
          {list.map((t) => {
            const broken = t.status === 'error' || t.status === 'missing';
            return (
              <div key={t.id} className={`flex flex-wrap items-center gap-x-5 gap-y-2 rounded-[14px] px-4 py-3.5 ${broken ? 'bg-err/[0.08]' : ''}`}>
                <span className={`w-36 text-base font-medium ${broken ? 'text-err' : ''}`}>{t.name}</span>
                <span className="w-28 font-mono text-sm">{t.version ?? '—'}</span>
                <span className="min-w-0 flex-[1_1_200px] text-sm text-muted">{t.note}</span>
                {broken && (
                  <Button variant="light" className="!h-9 !px-3.5 !text-sm" disabled={Boolean(busy)} onClick={repair}>
                    Reparar
                  </Button>
                )}
                <Badge tone={TONE[t.status]}>{LABEL[t.status]}</Badge>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Hint>
          {busy === 'repair'
            ? 'Reparando… si falta el modelo, se descargan 466 MB.'
            : 'Reparar vuelve a descargar lo que falte o esté dañado. Tus transcripciones no se tocan.'}
        </Hint>
        <div className="flex flex-wrap gap-2.5">
          <Button onClick={() => api.post('/api/open-folder')}><Icon name="folder" />Abrir carpeta</Button>
          <Button disabled={Boolean(busy)} onClick={recheck}>{busy === 'check' ? 'Revisando…' : 'Revisar de nuevo'}</Button>
          <Button variant="light" disabled={Boolean(busy)} onClick={repair}>{busy === 'repair' ? 'Reparando…' : 'Reparar todo'}</Button>
        </div>
      </div>
    </section>
  );
}
