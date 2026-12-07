import { useEffect, useState } from 'react';
import { Giorno } from '../components/Giorno.jsx';

// Guionizer se apaga, npx baja la versión nueva y la arranca; esta pestaña espera y se recarga sola
export default function Actualizando() {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(async () => {
      if (Date.now() - started > 5 * 60_000) {
        clearInterval(timer);
        return setFailed(true);
      }
      try {
        // La versión vieja se apaga al instante; si alguien responde, es la nueva
        if ((await fetch('/', { cache: 'no-store' })).ok) location.assign('/');
      } catch {}
    }, 2500);
    return () => clearInterval(timer);
  }, []);
  return (
    <main className="grid min-h-screen place-items-center px-6">
      <div className="flex flex-col items-center gap-5 text-center" role="status">
        <Giorno pose={failed ? 'error' : 'descargando'} width={220} />
        <h1 className="m-0 text-3xl font-bold tracking-tight">{failed ? 'No se pudo actualizar' : 'Actualizando Guionizer…'}</h1>
        <p className="m-0 max-w-md text-base leading-relaxed text-muted">
          {failed
            ? 'Revisa tu conexión y abre Guionizer otra vez desde Aplicaciones, Launchpad o Spotlight.'
            : 'Se descarga la versión nueva. Esta pestaña se recarga sola cuando termine; puede tardar un par de minutos.'}
        </p>
      </div>
    </main>
  );
}
