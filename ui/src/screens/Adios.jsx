import { Giorno } from '../components/Giorno.jsx';

// Pantalla final tras desinstalar: el servidor ya se apagó, aquí no se llama a la API
export default function Adios() {
  return (
    <main className="grid min-h-screen place-items-center px-6">
      <div className="flex flex-col items-center gap-5 text-center">
        <Giorno pose="despedida" width={220} />
        <h1 className="m-0 text-3xl font-bold tracking-tight">Guionizer se desinstaló</h1>
        <p className="m-0 max-w-md text-base leading-relaxed text-muted">
          Se borró todo de tu computadora. Ya puedes cerrar esta pestaña. Si algún día vuelves, basta con <code className="font-mono text-ink">npx guionizer</code>.
        </p>
      </div>
    </main>
  );
}
