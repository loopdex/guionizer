// Piezas comunes, con el lenguaje de las referencias: píldoras, segmentados, insignias, corchetes.
import { useEffect, useRef } from 'react';

const PILL = 'inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[15px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40';

export function Button({ variant = 'dark', className = '', ...props }) {
  const styles = {
    dark: 'border border-line-strong bg-raised text-ink hover:bg-chip',
    ghost: 'border border-line-strong bg-transparent text-ink hover:bg-raised',
    light: 'bg-inverse font-semibold text-on-inverse hover:opacity-90',
    danger: 'bg-danger font-semibold text-white hover:brightness-110',
    dangerText: 'border border-line-strong bg-raised text-err hover:bg-chip',
  };
  return <button type="button" className={`${PILL} ${styles[variant]} ${className}`} {...props} />;
}

export function IconButton({ label, className = '', children, ...props }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={`grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted transition-colors hover:bg-raised hover:text-ink ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Segmented({ label, options, value, onChange, size = 'md' }) {
  return (
    <div role="group" aria-label={label} className="flex gap-0.5 rounded-full border border-line bg-panel p-1">
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          aria-pressed={v === value}
          onClick={() => onChange(v)}
          className={`cursor-pointer rounded-full font-medium transition-colors ${size === 'sm' ? 'px-3 py-1.5 text-[13px]' : 'px-3.5 py-2 text-sm'} ${v === value ? 'bg-chip text-ink' : 'text-muted hover:text-ink'}`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ label, checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`flex h-[30px] w-[52px] shrink-0 cursor-pointer rounded-full p-[3px] transition-colors ${checked ? 'justify-end bg-primary' : 'justify-start bg-chip'}`}
    >
      <span className="size-6 rounded-full bg-white shadow-[0_1px_3px_rgba(0,0,0,0.25)]" />
    </button>
  );
}

const BADGE = {
  ok: 'bg-line text-ink',
  okGreen: 'bg-ok/15 text-ok',
  warn: 'bg-warn/15 text-warn',
  err: 'bg-err/15 text-err',
  primary: 'bg-primary-tint text-primary',
};

export function Badge({ tone = 'ok', children, className = '' }) {
  return <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-[13px] font-medium ${BADGE[tone]} ${className}`}>{children}</span>;
}

/** Dato entre corchetes, como en la referencia de terminal */
export function Bracket({ label, value, className = '' }) {
  return (
    <span className={`whitespace-pre font-mono text-[13px] text-muted ${className}`}>
      [ {label ? `${label}: ` : ''}
      <b className="font-medium text-ink">{value}</b> ]
    </span>
  );
}

export function Blocks({ value, total = 10, color = 'var(--primary)' }) {
  const on = Math.round((Math.max(0, Math.min(100, value)) / 100) * total);
  return (
    <span aria-hidden="true" className="flex gap-[3px]">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className="h-4 w-1.5 rounded-[2px]" style={{ background: i < on ? color : 'var(--color-track)' }} />
      ))}
    </span>
  );
}

export function Card({ as: Tag = 'section', className = '', ...props }) {
  return <Tag className={`rounded-[28px] border border-line bg-card ${className}`} {...props} />;
}

export function Panel({ as: Tag = 'div', className = '', ...props }) {
  return <Tag className={`rounded-[20px] bg-panel ${className}`} {...props} />;
}

export function Sparkle() {
  return (
    <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" className="shrink-0">
      <path d="M8 1c.4 3.6 1.4 4.6 5 5-3.6.4-4.6 1.4-5 5-.4-3.6-1.4-4.6-5-5 3.6-.4 4.6-1.4 5-5z" fill="var(--primary)" />
    </svg>
  );
}

export function Hint({ children }) {
  return (
    <p className="m-0 flex items-center gap-2 text-sm text-muted">
      <Sparkle />
      {children}
    </p>
  );
}

const PATHS = {
  trash: 'M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.8 6.5v4.5M9.2 6.5v4.5',
  check: 'M3.5 8.5l3 3 6-6.5',
  folder: 'M1.5 4.5v8h13v-7H8L6.5 3.5h-5z',
  search: 'M7 12A5 5 0 1 0 7 2a5 5 0 0 0 0 10zM10.6 10.6L14 14',
  close: 'M4 4l8 8M12 4l-8 8',
  plus: 'M8 3v10M3 8h10',
  chevron: 'M4 6l4 4 4-4',
  arrowUp: 'M8 13V3M4 7l4-4 4 4',
  copy: 'M5.5 5.5h7v8h-7zM3.5 10.5v-8h7',
  download: 'M8 2.5v8M4.5 7l3.5 3.5L11.5 7M3 13.5h10',
  dots: 'M3 8h.01M8 8h.01M13 8h.01',
  doc: 'M4 1.5h5.5l3 3v10h-8.5zM9.5 1.5v3h3M6 9l1.6 1.6L10.5 7.5',
  wave: 'M2 8h1.5M5 5.5v5M8 3v10M11 6v4M14 7.5v1',
};

export function Icon({ name, size = 16, strokeWidth = 1.6, className = '' }) {
  return (
    <svg viewBox="0 0 16 16" width={size} height={size} aria-hidden="true" className={`shrink-0 ${className}`}>
      <path d={PATHS[name]} fill="none" stroke="currentColor" strokeWidth={name === 'dots' ? 2.6 : strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Diálogo modal nativo: atrapa el foco y se cierra con Esc. */
export function Dialog({ open, onClose, labelledBy, children, width = 520 }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={labelledBy}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto max-w-[calc(100vw-32px)] rounded-[28px] border border-line bg-card p-0 text-ink shadow-[0_30px_80px_rgba(0,0,0,0.6)]"
      style={{ width }}
    >
      {open && <div className="flex flex-col gap-[18px] p-6">{children}</div>}
    </dialog>
  );
}

export function HeaderIcon({ tone = 'primary', children }) {
  const c = tone === 'ok' ? 'var(--color-ok)' : tone === 'err' ? 'var(--color-err)' : 'var(--primary)';
  return (
    <div className="grid size-[52px] shrink-0 place-items-center rounded-2xl border-2" style={{ borderColor: c, color: c, boxShadow: `0 0 20px color-mix(in srgb, ${c} 35%, transparent)` }}>
      {children}
    </div>
  );
}
