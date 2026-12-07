import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../App.jsx';
import { Giorno } from '../components/Giorno.jsx';
import { Bracket, Card, Icon, IconButton } from '../components/ui.jsx';
import { account, HOOK_GOAL, hookTone, when } from '../format.js';

// Todos los ganchos juntos: un archivo de inicios que funcionaron, para copiar o inspirarse
export default function Ganchos() {
  const { notify } = useApp();
  const [items, setItems] = useState(null);
  useEffect(() => {
    api.get('/api/transcripts').then((all) => setItems(all.filter((t) => t.hook)), (e) => notify(e.message, true));
  }, []);

  const copy = async (hook) => {
    await navigator.clipboard.writeText(hook);
    notify('Gancho copiado');
  };

  if (items === null) return null;
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <h1 className="m-0 flex items-baseline gap-3 text-[34px] font-bold tracking-tight">
          Ganchos <Bracket value={items.length} />
        </h1>
        <p className="m-0 text-base text-muted">
          El inicio de cada video que transcribiste. Un buen gancho atrapa en los primeros {HOOK_GOAL} segundos.
        </p>
      </div>

      {items.length === 0 ? (
        <Card className="flex flex-col items-center gap-5 px-8 py-14 text-center">
          <Giorno pose="vacio" width={220} />
          <h2 className="m-0 text-2xl font-semibold">Aún no hay ganchos</h2>
          <p className="m-0 max-w-md text-base text-muted">
            Aparecen cuando transcribes un Reel con el formato «Guion» (Ajustes › Limpieza).
          </p>
        </Card>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {items.map((t) => (
            <li key={t.id}>
              <Card className="flex items-start gap-4 px-6 py-5">
                <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                  <p className="m-0 text-[17px] leading-relaxed">{t.hook}</p>
                  <p className="m-0 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[13px] text-muted">
                    {t.hookSec !== null && (
                      <span className={hookTone(t.hookSec)} title={`Tarda ${t.hookSec} s en decirse`}>
                        {t.hookSec} s
                      </span>
                    )}
                    {account(t) && <span>{account(t)}</span>}
                    <span>{when(t.createdAt)}</span>
                    <a href={`#/resultado/${t.id}`} className="text-muted underline-offset-2 hover:text-ink">Ver guion</a>
                  </p>
                </div>
                <IconButton label="Copiar gancho" onClick={() => copy(t.hook)}><Icon name="copy" /></IconButton>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
