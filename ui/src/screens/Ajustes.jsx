import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { go, useApp } from '../App.jsx';
import { Giorno } from '../components/Giorno.jsx';
import { Button, Card, Panel, Segmented, Toggle, Icon, Bracket, Dialog } from '../components/ui.jsx';
import { PRESETS } from '../theme.js';
import { size } from '../format.js';

function Row({ label, hint, children, last }) {
  return (
    <div className={`flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-1 py-4 ${last ? '' : 'border-b border-line'}`}>
      <div className="min-w-0 flex-[1_1_260px]">
        <div className="text-[15px] font-medium">{label}</div>
        {hint && <div className="mt-1 text-[13px] text-muted">{hint}</div>}
      </div>
      {children}
    </div>
  );
}

function Section({ title, children }) {
  return (
    <Card aria-label={title} className="px-5 py-2">
      <h2 className="mx-1 mb-1 mt-3 text-[13px] font-semibold uppercase tracking-[0.06em] text-muted">{title}</h2>
      {children}
    </Card>
  );
}

function ColorPicker({ value, onChange }) {
  const [hex, setHex] = useState(value);
  useEffect(() => {
    setHex(value);
  }, [value]);
  const commit = () => (/^#[0-9a-f]{6}$/i.test(hex) ? onChange(hex) : setHex(value));
  return (
    <div className="flex flex-wrap items-center gap-2">
      {PRESETS.map(([label, c]) => (
        <button
          key={c}
          type="button"
          aria-label={label}
          aria-pressed={value.toUpperCase() === c}
          onClick={() => onChange(c)}
          className="size-8 cursor-pointer rounded-full"
          style={{ background: c, boxShadow: value.toUpperCase() === c ? '0 0 0 2px var(--color-card), 0 0 0 4px var(--color-ink)' : 'none' }}
        />
      ))}
      <label className="ml-1.5 flex h-10 items-center gap-2 rounded-full border border-line bg-panel pl-2 pr-3.5 focus-within:border-primary">
        <span className="size-6 rounded-full" style={{ background: /^#[0-9a-f]{6}$/i.test(hex) ? hex : value }} />
        <span className="sr-only">Código hex</span>
        <input
          value={hex}
          onChange={(e) => setHex(e.target.value.trim())}
          onBlur={commit}
          onKeyDown={(e) => e.key === 'Enter' && commit()}
          maxLength={7}
          className="w-[76px] border-0 bg-transparent font-mono text-sm text-ink outline-none"
        />
      </label>
    </div>
  );
}

function FillerList({ words, onChange }) {
  const [draft, setDraft] = useState('');
  const add = (e) => {
    e.preventDefault();
    const w = draft.trim().toLowerCase();
    if (w && !words.includes(w)) onChange([...words, w]);
    setDraft('');
  };
  return (
    <div className="flex w-full flex-wrap items-center gap-2">
      {words.map((w) => (
        <span key={w} className="inline-flex h-8 items-center gap-1 rounded-full bg-chip pl-3 pr-1 text-sm">
          {w}
          <button
            type="button"
            aria-label={`Quitar «${w}»`}
            onClick={() => onChange(words.filter((x) => x !== w))}
            className="grid size-6 cursor-pointer place-items-center rounded-full text-muted hover:bg-raised hover:text-ink"
          >
            <Icon name="close" size={11} strokeWidth={2} />
          </button>
        </span>
      ))}
      <form onSubmit={add} className="flex">
        <label className="flex h-8 items-center rounded-full border border-dashed border-line-strong px-3 focus-within:border-primary">
          <span className="sr-only">Agregar muletilla</span>
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            maxLength={40}
            placeholder="+ Agregar"
            className="w-24 border-0 bg-transparent text-sm text-ink outline-none placeholder:text-muted"
          />
        </label>
      </form>
    </div>
  );
}

const BAR = [
  ['models', 'Modelo', '#E5173F'],
  ['bin', 'Herramientas', '#FF7A1A'],
  ['history', 'Historial', '#FFB020'],
];

export default function Ajustes() {
  const { config, updateConfig, notify } = useApp();
  const [storage, setStorage] = useState(null);
  const [plan, setPlan] = useState(null);
  const [dialog, setDialog] = useState(null); // 'vaciar' | 'desinstalar'
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);

  const loadStorage = () => api.get('/api/storage').then(setStorage);
  useEffect(() => {
    loadStorage();
  }, []);

  const [found, setFound] = useState([]); // navegadores instalados, el principal primero
  useEffect(() => {
    api.get('/api/browsers').then(setFound, () => {});
  }, []);

  if (!config) return null;

  const set = (patch) => updateConfig(patch).catch((e) => notify(e.message, true));
  const setCleaning = (k, v) => set({ cleaning: { [k]: v } });

  const browserHint =
    config.browser === 'auto' && found.length
      ? `Usa ${found[0].name}, tu navegador principal${found.length > 1 ? `; si ahí no tienes sesión, prueba ${found.slice(1).map((b) => b.name).join(' y ')}` : ''}. Solo cuando un video pide iniciar sesión. Nunca se guarda tu contraseña.`
      : 'Se usa solo cuando un video pide iniciar sesión. Nunca se guarda tu contraseña.';

  const openFolder = () => api.post('/api/open-folder').catch((e) => notify(e.message, true));
  const chooseFolder = async () => {
    try {
      const c = await api.post('/api/choose-folder');
      await updateConfig({ outputDir: c.outputDir });
    } catch (e) {
      notify(e.message, true);
    }
  };

  const emptyHistory = async () => {
    setBusy(true);
    try {
      const { deleted } = await api.post('/api/transcripts/delete', { all: true });
      notify(deleted === 1 ? 'Se borró 1 transcripción' : `Se borraron ${deleted} transcripciones`);
      await loadStorage();
      setDialog(null);
    } catch (e) {
      notify(e.message, true);
    }
    setBusy(false);
  };

  const openUninstall = async () => {
    setTyped('');
    setPlan(await api.get('/api/uninstall'));
    setDialog('desinstalar');
  };

  const doUninstall = async () => {
    setBusy(true);
    try {
      await api.post('/api/uninstall', { confirm: typed });
      go('adios');
    } catch (e) {
      notify(e.message, true);
      setBusy(false);
    }
  };

  const total = storage ? Math.max(1, storage.models + storage.bin + storage.history) : 1;
  const home = storage?.path.replace(/^\/Users\/[^/]+/, '~') ?? '~/.guionizer';

  return (
    <>
      <h1 className="m-0 text-[32px] font-bold tracking-tight">Ajustes</h1>

      <Section title="Apariencia">
        <Row label="Tema" hint="Automático sigue el modo claro u oscuro de tu Mac.">
          <Segmented
            label="Tema"
            options={[['dark', 'Oscuro'], ['light', 'Claro'], ['system', 'Automático']]}
            value={config.theme}
            onChange={(theme) => set({ theme })}
          />
        </Row>
        <Row label="Color primario" hint="Cambia botones, progreso y las orejas de Giorno. Si se lee mal sobre el fondo, se ajusta solo." last>
          <ColorPicker value={config.color} onChange={(color) => set({ color })} />
        </Row>
      </Section>

      <Section title="Transcripción">
        <Row label="Modelo de Whisper" hint="Es el único modelo: buena precisión en español.">
          <Bracket value="small · 466 MB" className="!text-sm" />
        </Row>
        <Row label="Idioma" hint="Siempre español. Si un Reel está en inglés, elígelo al transcribir; no se guarda." last>
          <Bracket value="español" className="!text-sm" />
        </Row>
      </Section>

      <Section title="Instagram">
        <Row label="Navegador para la sesión" hint={browserHint}>
          <Segmented
            label="Navegador"
            options={[['auto', 'Automático'], ['chrome', 'Chrome'], ['safari', 'Safari'], ['firefox', 'Firefox'], ['none', 'Ninguno']]}
            value={config.browser}
            onChange={(browser) => set({ browser })}
          />
        </Row>
        <Row label="Usar el yt-dlp de Guionizer" hint="Apágalo para usar el que ya tienes instalado." last>
          <Toggle label="Usar el yt-dlp de Guionizer" checked={config.ownYtDlp} onChange={(ownYtDlp) => set({ ownYtDlp })} />
        </Row>
      </Section>

      <Section title="Limpieza">
        <Row label="Formato" hint="Guion separa Gancho, Desarrollo, Cierre y CTA, y marca [Música] y [Pausa].">
          <Segmented
            label="Formato"
            options={[['guion', 'Guion'], ['parrafos', 'Párrafos'], ['corrido', 'Texto corrido']]}
            value={config.cleaning.format}
            onChange={(v) => setCleaning('format', v)}
          />
        </Row>
        <Row label="Quitar muletillas" hint="Los sonidos (eh, mmm) siempre se quitan. Estas palabras solo cuando van sueltas entre comas. Solo en español.">
          <Toggle label="Quitar muletillas" checked={config.cleaning.fillers} onChange={(v) => setCleaning('fillers', v)} />
          {config.cleaning.fillers && <FillerList words={config.cleaning.fillerWords} onChange={(v) => setCleaning('fillerWords', v)} />}
        </Row>
        <Row label="Quitar repeticiones" hint="«que que» queda como «que».">
          <Toggle label="Quitar repeticiones" checked={config.cleaning.repeats} onChange={(v) => setCleaning('repeats', v)} />
        </Row>
        <Row label="Carpeta de salida" hint="Donde se guardan los .txt que descargas." last>
          <div className="flex items-center gap-2.5">
            <span className="max-w-[260px] truncate font-mono text-[13px] text-muted">{config.outputDir.replace(/^\/Users\/[^/]+/, '~')}</span>
            <Button onClick={chooseFolder}>Cambiar</Button>
          </div>
        </Row>
      </Section>

      <Card aria-label="Datos" className="flex flex-col gap-4 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="m-0 text-[13px] font-semibold uppercase tracking-[0.06em] text-muted">Datos</h2>
          <span className="whitespace-pre font-mono text-[13px] text-muted">
            {home}  [ <b className="font-medium text-ink">{storage ? size(storage.total) : '…'}</b> ]
          </span>
        </div>
        {storage && (
          <Panel className="flex flex-col gap-3.5 p-[18px]">
            <div aria-hidden="true" className="flex h-3.5 gap-[3px]">
              {BAR.map(([k, , c]) => (
                <span key={k} className="min-w-1.5 rounded-[3px]" style={{ flex: `${storage[k] / total} 1 0`, background: c }} />
              ))}
            </div>
            <div className="flex flex-wrap gap-x-6 gap-y-2">
              {BAR.map(([k, label, c]) => (
                <span key={k} className="flex items-center gap-2 whitespace-pre font-mono text-[13px] text-muted">
                  <span className="size-2 rounded-[2px]" style={{ background: c }} />
                  {label} <b className="font-medium text-ink">{size(storage[k])}</b>
                </span>
              ))}
            </div>
          </Panel>
        )}
        <div>
          <Row label="Cerrar Guionizer" hint="Lo apaga en tu Mac. Se vuelve a abrir desde Aplicaciones, Launchpad o Spotlight. Si cierras todas las pestañas, se apaga solo a los 5 minutos.">
            <Button onClick={() => api.post('/api/shutdown').then(() => go('cerrado'), (e) => notify(e.message, true))}>Cerrar Guionizer</Button>
          </Row>
          <Row label="Abrir carpeta" hint={`Abre ${home} en el Finder.`}>
            <Button onClick={openFolder}><Icon name="folder" />Abrir carpeta</Button>
          </Row>
          <Row label="Vaciar historial" hint={`Borra ${storage?.transcripts ?? 'las'} transcripciones de tu computadora. No se puede deshacer.`}>
            <Button variant="dangerText" disabled={!storage?.transcripts} onClick={() => setDialog('vaciar')}><Icon name="trash" />Vaciar historial</Button>
          </Row>
          <Row label="Desinstalar Guionizer" hint={`Borra ${home} completo y el programa. Node.js no se toca.`} last>
            <Button variant="danger" onClick={openUninstall}>Desinstalar Guionizer</Button>
          </Row>
        </div>
      </Card>

      <p className="m-0 text-center font-mono text-xs text-muted">
        Guionizer {__APP_VERSION__} · licencia MIT · by Loopdex
      </p>

      <Dialog open={dialog === 'vaciar'} onClose={() => setDialog(null)} labelledBy="vaciar-title">
        <h2 id="vaciar-title" className="m-0 text-[22px] font-semibold">¿Vaciar el historial?</h2>
        <p className="m-0 text-[15px] leading-relaxed text-muted">
          Se borran las {storage?.transcripts} transcripciones de tu computadora. No pasan por la Papelera y no se pueden recuperar. Tus categorías se quedan.
        </p>
        <div className="flex justify-end gap-2.5">
          <Button onClick={() => setDialog(null)}>Cancelar</Button>
          <Button variant="danger" disabled={busy} onClick={emptyHistory}>Borrar para siempre</Button>
        </div>
      </Dialog>

      <Dialog open={dialog === 'desinstalar'} onClose={() => !busy && setDialog(null)} labelledBy="des-title" width={560}>
        <div className="flex items-center gap-4">
          <Giorno pose="despedida" width={88} className="shrink-0" />
          <div>
            <h2 id="des-title" className="m-0 text-[22px] font-semibold">Desinstalar Guionizer</h2>
            <p className="m-0 mt-1.5 text-[15px] leading-normal text-muted">Se borra todo esto de tu computadora. Node.js no se toca.</p>
          </div>
        </div>
        {plan && (
          <ul className="m-0 list-none rounded-[20px] bg-panel px-[18px] py-2 font-mono text-[13px]">
            {[
              [`${home}/models`, size(plan.models)],
              [`${home}/bin`, size(plan.bin)],
              [`${home}/transcripts (${plan.transcripts})`, size(plan.history)],
              ['Ajustes y categorías', size(plan.other)],
              [{ npx: 'El programa (caché de npx)', global: 'El programa (npm global)', app: 'El programa', dev: 'El programa (no aplica en desarrollo)' }[plan.install], ''],
              ...plan.apps.map((a) => [a.replace(/^\/Users\/[^/]+/, '~'), 'app']),
            ].map(([a, b]) => (
              <li key={a} className="flex justify-between gap-4 py-2">
                <span>{a}</span>
                <span className="text-muted">{b}</span>
              </li>
            ))}
            <li className="flex justify-between border-t border-line pb-1.5 pt-2.5">
              <span>Total</span>
              <span>{size(plan.total)}</span>
            </li>
          </ul>
        )}
        <label className="flex flex-col gap-2 text-sm text-muted">
          <span>Escribe <b className="font-mono font-medium text-ink">ELIMINAR</b> para confirmar</span>
          <input
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            spellCheck={false}
            className="h-[46px] rounded-[14px] border border-line-strong bg-panel px-4 font-mono text-[15px] text-ink caret-err outline-none focus:border-err"
          />
        </label>
        <div className="flex justify-end gap-2.5">
          <Button disabled={busy} onClick={() => setDialog(null)}>Cancelar</Button>
          <Button variant="danger" disabled={typed !== 'ELIMINAR' || busy} onClick={doUninstall}>Desinstalar todo</Button>
        </div>
      </Dialog>
    </>
  );
}
