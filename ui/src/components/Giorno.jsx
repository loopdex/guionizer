// Giorno: los SVG son archivos propios del paquete; toman --primary en orejas, nariz y detalles.
import bienvenida from '../../../assets/giorno/bienvenida.svg?raw';
import procesando from '../../../assets/giorno/procesando.svg?raw';
import listo from '../../../assets/giorno/listo.svg?raw';
import error from '../../../assets/giorno/error.svg?raw';
import vacio from '../../../assets/giorno/vacio.svg?raw';
import despedida from '../../../assets/giorno/despedida.svg?raw';
import descargando from '../../../assets/giorno/descargando.svg?raw';
import transcribiendo from '../../../assets/giorno/transcribiendo.svg?raw';
import limpiando from '../../../assets/giorno/limpiando.svg?raw';
import buscando from '../../../assets/giorno/buscando.svg?raw';

const POSES = { bienvenida, procesando, listo, error, vacio, despedida, descargando, transcribiendo, limpiando, buscando };

export function Giorno({ pose = 'bienvenida', width = 200, className = '' }) {
  return (
    <div
      className={`[&>svg]:h-auto [&>svg]:w-full ${className}`}
      style={{ width }}
      dangerouslySetInnerHTML={{ __html: POSES[pose] }}
    />
  );
}

export function Logo({ size = 36 }) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
      <circle cx="50" cy="50" r="50" fill="var(--primary)" />
      <path d="M22 50 L26 14 L50 32 Z M78 50 L74 14 L50 32 Z" fill="#111113" stroke="#111113" strokeWidth="5" strokeLinejoin="round" />
      <ellipse cx="50" cy="60" rx="34" ry="28" fill="#111113" />
      <circle cx="37" cy="60" r="11" fill="#F2EEDC" />
      <circle cx="63" cy="60" r="11" fill="#F2EEDC" />
      <circle cx="38" cy="61" r="7.5" fill="#111113" />
      <circle cx="62" cy="61" r="7.5" fill="#111113" />
    </svg>
  );
}
