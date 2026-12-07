import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api.js';
import { applyTheme } from './theme.js';
import { Logo } from './components/Giorno.jsx';
import Inicio from './screens/Inicio.jsx';
import Procesando from './screens/Procesando.jsx';
import Resultado from './screens/Resultado.jsx';
import Historial from './screens/Historial.jsx';
import Ganchos from './screens/Ganchos.jsx';
import Ajustes from './screens/Ajustes.jsx';
import Estado from './screens/Estado.jsx';
import Adios from './screens/Adios.jsx';
import Actualizando from './screens/Actualizando.jsx';

const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

// Rutas con # para que funcionen Atrás y Recargar sin configurar el servidor
function useRoute() {
  const read = () => location.hash.replace(/^#\/?/, '').split('/');
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const on = () => {
      setRoute(read());
      window.scrollTo(0, 0);
    };
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  return route;
}

export const go = (path) => {
  location.hash = '#/' + path;
};

const NAV = [['', 'Inicio'], ['historial', 'Historial'], ['ganchos', 'Ganchos'], ['ajustes', 'Ajustes']];

function Header({ page, problems }) {
  const active = page === 'procesando' || page === 'resultado' ? '' : page;
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <a href="#/" className="flex items-center gap-3 text-ink no-underline">
        <Logo />
        <span className="flex items-baseline gap-2">
          <span className="text-lg font-bold tracking-tight">Guionizer</span>
          <span className="text-[13px] text-muted">by Loopdex</span>
        </span>
      </a>
      <nav aria-label="Secciones" className="flex gap-1 rounded-full border border-line bg-card p-1">
        {NAV.map(([path, label]) => (
          <a
            key={path}
            href={`#/${path}`}
            aria-current={active === path ? 'page' : undefined}
            className={`rounded-full px-4 py-2 text-sm font-medium no-underline transition-colors ${active === path ? 'bg-chip text-ink' : 'text-muted hover:text-ink'}`}
          >
            {label}
          </a>
        ))}
      </nav>
      <a
        href="#/estado"
        className={`flex items-center gap-2 rounded-full px-3.5 py-2 text-[13px] font-medium no-underline ${problems === null ? 'bg-line text-muted' : problems ? 'bg-err/15 text-err' : 'bg-ok/15 text-ok'}`}
      >
        <span className={`size-2 rounded-full ${problems === null ? 'bg-muted' : problems ? 'bg-err' : 'bg-ok'}`} />
        {problems === null ? 'Revisando…' : problems ? `${problems} ${problems === 1 ? 'problema' : 'problemas'}` : 'Todo listo'}
      </a>
    </header>
  );
}

function Toast({ toast }) {
  if (!toast) return null;
  return (
    <div role="status" className="fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
      <div className={`flex max-w-xl items-center gap-3 rounded-full border px-5 py-3 text-sm shadow-[0_20px_60px_rgba(0,0,0,0.5)] [animation:rise_.2s_ease-out] ${toast.error ? 'border-err/30 bg-toast-err text-err' : 'border-line-strong bg-raised text-ink'}`}>
        {toast.text}
      </div>
    </div>
  );
}

export default function App() {
  const [page = '', param] = useRoute();
  const [config, setConfig] = useState(null);
  const [categories, setCategories] = useState([]);
  const [tools, setTools] = useState(null);
  const [toast, setToast] = useState(null);

  const notify = useCallback((text, error = false) => {
    setToast({ text, error, at: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), toast.error ? 6000 : 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const refreshCategories = useCallback(() => api.get('/api/categories').then(setCategories), []);
  const refreshTools = useCallback(() => api.get('/api/system').then(setTools).catch(() => {}), []);

  useEffect(() => {
    api.get('/api/config').then((c) => {
      setConfig(c);
      applyTheme(c.color, c.theme);
    });
    refreshCategories();
    refreshTools();
  }, [refreshCategories, refreshTools]);

  const updateConfig = async (patch) => {
    const c = await api.patch('/api/config', patch);
    setConfig(c);
    applyTheme(c.color, c.theme);
    return c;
  };

  // Si Guionizer se cierra (botón, Ctrl+C o se apagó solo), la pestaña lo dice en vez de fallar
  const [link, setLink] = useState(0);
  const away = page === 'adios' || page === 'cerrado' || page === 'actualizando';
  useEffect(() => {
    if (away) return;
    const es = api.presence();
    es.onerror = async () => {
      es.close();
      try {
        await api.get('/api/config');
        setLink((n) => n + 1); // corte breve: se vuelve a conectar
      } catch (e) {
        if (e.status === 401) location.reload(); // Guionizer se reinició: hay token nuevo
        else go('cerrado');
      }
    };
    return () => es.close();
  }, [away, link]);

  const [update, setUpdate] = useState(null);
  useEffect(() => {
    api.get('/api/update').then(setUpdate, () => {});
  }, []);
  const startUpdate = () => api.post('/api/update').then(() => go('actualizando'), (e) => notify(e.message, true));

  const problems = tools ? tools.filter((t) => t.status === 'error' || t.status === 'missing').length : null;
  const ctx = { config, updateConfig, setConfig, categories, refreshCategories, tools, setTools, refreshTools, notify };

  if (page === 'adios') return <Adios />;
  if (page === 'cerrado') return <Adios closed />;
  if (page === 'actualizando') return <Actualizando />;

  const screens = {
    '': <Inicio />,
    procesando: <Procesando key={param} id={param} />,
    resultado: <Resultado id={param} />,
    historial: <Historial />,
    ganchos: <Ganchos />,
    ajustes: <Ajustes />,
    estado: <Estado />,
  };

  return (
    <AppContext.Provider value={ctx}>
      <div className="min-h-screen px-6 pb-12 pt-6">
        <div className="mx-auto flex max-w-[1080px] flex-col gap-8">
          <Header page={page} problems={problems} />
          {update?.available && page !== 'procesando' && (
            <div role="status" className="flex flex-wrap items-center gap-3 rounded-[20px] border border-primary-tint bg-primary-soft py-2.5 pl-5 pr-2.5">
              <span className="flex-1 text-[15px]">
                Hay una versión nueva de Guionizer: <b className="font-mono font-medium">{update.latest}</b>
                <span className="text-muted"> (tienes {update.current})</span>
              </span>
              <button type="button" onClick={startUpdate} className="h-10 cursor-pointer rounded-full bg-primary px-5 text-sm font-semibold text-on-primary hover:brightness-110">
                Actualizar
              </button>
            </div>
          )}
          <main className="flex flex-col gap-8">{screens[page] ?? screens['']}</main>
        </div>
      </div>
      <Toast toast={toast} />
    </AppContext.Provider>
  );
}
