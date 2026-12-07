import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { useApp } from '../App.jsx';
import { Giorno } from '../components/Giorno.jsx';
import { Button, Card, Segmented, Icon, IconButton, Bracket, Dialog } from '../components/ui.jsx';
import { PRESETS } from '../theme.js';
import { account, dateGroup, mmss, SOURCES, when } from '../format.js';

// ---------- Crear o editar una categoría
export function CategoryDialog({ open, onClose, category, onSaved }) {
  const { refreshCategories, notify } = useApp();
  const [name, setName] = useState('');
  const [color, setColor] = useState(PRESETS[0][1]);
  useEffect(() => {
    if (open) {
      setName(category?.name ?? '');
      setColor(category?.color ?? PRESETS[(Math.random() * PRESETS.length) | 0][1]);
    }
  }, [open, category]);

  const save = async (e) => {
    e.preventDefault();
    try {
      const saved = category ? await api.patch(`/api/categories/${category.id}`, { name, color }) : await api.post('/api/categories', { name, color });
      await refreshCategories();
      onSaved?.(saved);
      onClose();
    } catch (err) {
      notify(err.message, true);
    }
  };

  return (
    <Dialog open={open} onClose={onClose} labelledBy="cat-title" width={440}>
      <form onSubmit={save} className="flex flex-col gap-[18px]">
        <h2 id="cat-title" className="m-0 text-[22px] font-semibold">{category ? 'Editar categoría' : 'Nueva categoría'}</h2>
        <label className="flex flex-col gap-2 text-sm text-muted">
          Nombre
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            required
            autoFocus
            placeholder="Por ejemplo: Ganchos"
            className="h-[46px] rounded-[14px] border border-line-strong bg-panel px-4 text-[15px] text-ink outline-none focus:border-primary"
          />
        </label>
        <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
          <legend className="mb-2 p-0 text-sm text-muted">Color</legend>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map(([label, hex]) => (
              <button
                key={hex}
                type="button"
                aria-label={label}
                aria-pressed={color === hex}
                onClick={() => setColor(hex)}
                className="size-8 cursor-pointer rounded-full"
                style={{ background: hex, boxShadow: color === hex ? '0 0 0 2px var(--color-card), 0 0 0 4px var(--color-ink)' : 'none' }}
              />
            ))}
          </div>
        </fieldset>
        <div className="flex justify-end gap-2.5">
          <Button onClick={onClose}>Cancelar</Button>
          <Button variant="light" type="submit" disabled={!name.trim()}>Guardar</Button>
        </div>
      </form>
    </Dialog>
  );
}

// ---------- Selector de categoría en forma de píldora
export function CategorySelect({ value, onChange, label = 'Categoría', placeholder, prefix }) {
  const { categories } = useApp();
  const [creating, setCreating] = useState(false);
  const current = categories.find((c) => c.id === value);
  return (
    <>
      <label className="relative inline-flex h-11 items-center gap-2 rounded-full border border-line-strong px-4 text-[15px] font-medium hover:bg-raised">
        <span className={prefix ? 'text-muted' : 'sr-only'}>{prefix ?? label}</span>
        {!placeholder && <span className="size-2 rounded-full" style={{ background: current?.color ?? '#8E8E93' }} />}
        <span>{placeholder ?? current?.name ?? 'Sin categoría'}</span>
        <Icon name="chevron" size={12} />
        <select
          value={placeholder ? '__placeholder' : (value ?? '')}
          onChange={(e) => (e.target.value === '__new' ? setCreating(true) : onChange(e.target.value || null))}
          className="absolute inset-0 cursor-pointer opacity-0"
        >
          {placeholder && <option value="__placeholder" disabled>{placeholder}</option>}
          <option value="">Sin categoría</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
          <option value="__new">+ Nueva categoría…</option>
        </select>
      </label>
      <CategoryDialog open={creating} onClose={() => setCreating(false)} onSaved={(c) => onChange(c.id)} />
    </>
  );
}

function Checkbox({ checked, onChange, label }) {
  return (
    <label className="flex cursor-pointer items-center">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} aria-label={label} className="peer sr-only" />
      <span className={`grid size-[22px] place-items-center rounded-[7px] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary ${checked ? 'bg-primary text-on-primary' : 'border-2 border-line-strong'}`}>
        {checked && <Icon name="check" size={14} strokeWidth={2} />}
      </span>
    </label>
  );
}

const GROUPINGS = [['category', 'Categoría'], ['date', 'Fecha'], ['account', 'Cuenta'], ['source', 'Origen']];
const DATE_ORDER = ['Hoy', 'Esta semana', 'Este mes', 'Antes'];

export default function Historial() {
  const { categories, refreshCategories, notify } = useApp();
  const [items, setItems] = useState(null);
  const [query, setQuery] = useState('');
  const [groupBy, setGroupBy] = useState('category');
  const [filter, setFilter] = useState('all');
  const [selected, setSelected] = useState(new Set());
  const [confirm, setConfirm] = useState(null); // { ids, titles } | { category }
  const [editing, setEditing] = useState(null); // categoría en edición, o 'new'
  const [menu, setMenu] = useState(null);

  const load = () => api.get('/api/transcripts').then(setItems);
  useEffect(() => {
    load();
  }, []);

  const catById = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c])), [categories]);

  const visible = useMemo(() => {
    if (!items) return [];
    const q = query.trim().toLowerCase();
    return items.filter(
      (t) =>
        (filter === 'all' || (filter === 'none' ? !t.categoryId || !catById[t.categoryId] : t.categoryId === filter)) &&
        (!q || [t.title, t.body, account(t)].some((s) => s?.toLowerCase().includes(q))),
    );
  }, [items, query, filter, catById]);

  const groups = useMemo(() => {
    const map = new Map();
    const add = (key, label, color, t) => {
      if (!map.has(key)) map.set(key, { key, label, color, items: [] });
      map.get(key).items.push(t);
    };
    if (groupBy === 'category') {
      for (const c of categories) map.set(c.id, { key: c.id, label: c.name, color: c.color, category: c, items: [] });
      for (const t of visible) {
        const c = catById[t.categoryId];
        add(c ? c.id : 'none', c ? c.name : 'Sin categoría', c ? c.color : '#8E8E93', t);
      }
    } else if (groupBy === 'date') {
      for (const label of DATE_ORDER) map.set(label, { key: label, label, items: [] });
      for (const t of visible) add(dateGroup(t.createdAt), dateGroup(t.createdAt), null, t);
    } else if (groupBy === 'account') {
      for (const t of visible) add(account(t) ?? '', account(t) ?? 'Sin cuenta', null, t);
    } else {
      for (const t of visible) add(t.source?.type ?? 'web', SOURCES[t.source?.type] ?? 'Otro sitio', null, t);
    }
    // «Sin cuenta» va al final
    return [...map.values()].filter((g) => g.items.length).sort((a, b) => (a.key === '') - (b.key === ''));
  }, [visible, groupBy, categories, catById]);

  const toggle = (id, on) => {
    const next = new Set(selected);
    on ? next.add(id) : next.delete(id);
    setSelected(next);
  };

  const askDelete = (ids) => setConfirm({ ids, titles: items.filter((t) => ids.includes(t.id)).map((t) => t.title) });

  const doDelete = async () => {
    try {
      if (confirm.category) {
        await api.del(`/api/categories/${confirm.category.id}`);
        await refreshCategories();
        if (filter === confirm.category.id) setFilter('all');
        notify(`Se borró la categoría «${confirm.category.name}»`);
      } else {
        const { deleted } = await api.post('/api/transcripts/delete', { ids: confirm.ids });
        setSelected(new Set());
        notify(deleted === 1 ? 'Se borró 1 transcripción' : `Se borraron ${deleted} transcripciones`);
      }
      await load();
    } catch (e) {
      notify(e.message, true);
    }
    setConfirm(null);
  };

  const moveSelected = async (categoryId) => {
    try {
      await Promise.all([...selected].map((id) => api.patch(`/api/transcripts/${id}`, { categoryId })));
      setSelected(new Set());
      await load();
      notify('Transcripciones movidas');
    } catch (e) {
      notify(e.message, true);
    }
  };

  if (items === null) return null;

  if (items.length === 0) {
    return (
      <Card className="flex flex-col items-center gap-5 px-8 py-14 text-center">
        <Giorno pose="vacio" width={220} />
        <h1 className="m-0 text-2xl font-semibold">Aún no hay transcripciones</h1>
        <p className="m-0 max-w-md text-base text-muted">Cuando transcribas tu primer Reel, aparecerá aquí para que lo busques y lo ordenes por categorías.</p>
        <a href="#/" className="inline-flex h-11 items-center rounded-full bg-inverse px-5 text-[15px] font-semibold text-on-inverse no-underline">Transcribir un Reel</a>
      </Card>
    );
  }

  const counts = Object.fromEntries(categories.map((c) => [c.id, items.filter((t) => t.categoryId === c.id).length]));
  const noneCount = items.filter((t) => !t.categoryId || !catById[t.categoryId]).length;
  const chip = (active) => `inline-flex h-10 cursor-pointer items-center gap-2 rounded-full px-4 text-sm font-medium transition-colors ${active ? 'bg-chip text-ink' : 'border border-line text-ink hover:bg-raised'}`;

  return (
    <>
      <div className="flex flex-wrap items-center gap-4">
        <h1 className="m-0 text-[32px] font-bold tracking-tight">
          Historial <Bracket value={items.length} className="align-middle !text-[15px]" />
        </h1>
        <span className="flex-1" />
        <label className="flex h-11 flex-[0_1_320px] items-center gap-2.5 rounded-full border border-line bg-card px-4 text-muted focus-within:border-primary">
          <Icon name="search" />
          <span className="sr-only">Buscar en el historial</span>
          <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar en el historial" className="min-w-0 flex-1 border-0 bg-transparent text-[15px] text-ink outline-none" />
        </label>
        <div className="flex items-center gap-2.5">
          <span className="text-sm text-muted">Agrupar por</span>
          <Segmented label="Agrupar por" options={GROUPINGS} value={groupBy} onChange={setGroupBy} />
        </div>
      </div>

      <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por categoría">
        <button type="button" aria-pressed={filter === 'all'} onClick={() => setFilter('all')} className={chip(filter === 'all')}>
          Todas <span className="text-muted">{items.length}</span>
        </button>
        {categories.map((c) => (
          <button key={c.id} type="button" aria-pressed={filter === c.id} onClick={() => setFilter(c.id)} className={chip(filter === c.id)}>
            <span className="size-2 rounded-full" style={{ background: c.color }} />
            {c.name} <span className="text-muted">{counts[c.id]}</span>
          </button>
        ))}
        {noneCount > 0 && (
          <button type="button" aria-pressed={filter === 'none'} onClick={() => setFilter('none')} className={chip(filter === 'none')}>
            <span className="size-2 rounded-full bg-muted" />
            Sin categoría <span className="text-muted">{noneCount}</span>
          </button>
        )}
        <button type="button" onClick={() => setEditing('new')} className="inline-flex h-10 cursor-pointer items-center rounded-full border border-dashed border-line-strong px-4 text-sm font-medium text-muted hover:text-ink">
          + Nueva categoría
        </button>
      </div>

      {selected.size > 0 && (
        <div role="region" aria-label="Selección" className="sticky top-3 z-10 flex flex-wrap items-center gap-3 rounded-full border border-primary-tint bg-raised py-2.5 pl-5 pr-2.5 shadow-[0_10px_40px_rgba(0,0,0,0.5)]">
          <span className="text-[15px] font-medium">{selected.size === 1 ? '1 seleccionada' : `${selected.size} seleccionadas`}</span>
          <span className="flex-1" />
          <CategorySelect onChange={moveSelected} label="Mover a" placeholder="Mover a…" />
          <Button variant="dangerText" onClick={() => askDelete([...selected])}><Icon name="trash" />Borrar</Button>
          <IconButton label="Quitar selección" className="size-11" onClick={() => setSelected(new Set())}><Icon name="close" /></IconButton>
        </div>
      )}

      {groups.length === 0 && (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <Giorno pose="buscando" width={170} />
          <p className="m-0 text-base text-muted">{query.trim() ? `No hay resultados para «${query.trim()}».` : 'No hay transcripciones en esta categoría.'}</p>
        </div>
      )}

      {groups.map((g) => (
        <Card key={g.key} aria-label={g.label} className="p-2">
          <div className="relative flex items-center gap-2.5 px-3.5 pb-2 pt-3">
            {g.color && <span className="size-2.5 rounded-full" style={{ background: g.color }} />}
            <h2 className="m-0 text-base font-semibold">
              {g.label} <span className="font-normal text-muted">{g.items.length}</span>
            </h2>
            <span className="flex-1" />
            {g.category && (
              <>
                <IconButton label={`Opciones de ${g.label}`} aria-expanded={menu === g.key} onClick={() => setMenu(menu === g.key ? null : g.key)}>
                  <Icon name="dots" />
                </IconButton>
                {menu === g.key && (
                  <div role="menu" className="absolute right-2 top-12 z-20 flex w-48 flex-col rounded-2xl border border-line-strong bg-raised p-1.5 shadow-[0_20px_60px_rgba(0,0,0,0.5)]">
                    <button role="menuitem" type="button" className="cursor-pointer rounded-xl px-3 py-2.5 text-left text-sm hover:bg-chip" onClick={() => { setMenu(null); setEditing(g.category); }}>
                      Renombrar o cambiar color
                    </button>
                    <button role="menuitem" type="button" className="cursor-pointer rounded-xl px-3 py-2.5 text-left text-sm text-err hover:bg-chip" onClick={() => { setMenu(null); setConfirm({ category: g.category }); }}>
                      Borrar categoría
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
          {g.items.map((t) => {
            const on = selected.has(t.id);
            return (
              <div key={t.id} className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl px-3.5 py-3 transition-colors ${on ? 'bg-primary-soft' : 'hover:bg-line'}`}>
                <Checkbox checked={on} onChange={(v) => toggle(t.id, v)} label={`Seleccionar ${t.title}`} />
                <a href={`#/resultado/${t.id}`} className="min-w-0 flex-[1_1_260px] truncate text-[15px] font-medium text-ink no-underline hover:underline">{t.title}</a>
                <span className="w-36 truncate font-mono text-xs text-muted" title={account(t) ?? undefined}>{account(t) ?? SOURCES[t.source?.type] ?? ''}</span>
                <Bracket value={mmss(t.duration)} />
                <span className="w-[84px] whitespace-nowrap text-right text-[13px] text-muted">{when(t.createdAt)}</span>
                <IconButton label={`Borrar ${t.title}`} onClick={() => askDelete([t.id])}><Icon name="trash" /></IconButton>
              </div>
            );
          })}
        </Card>
      ))}

      <CategoryDialog open={Boolean(editing)} onClose={() => setEditing(null)} category={editing === 'new' ? null : editing} />

      <Dialog open={Boolean(confirm)} onClose={() => setConfirm(null)} labelledBy="del-title">
        {confirm?.category ? (
          <>
            <h2 id="del-title" className="m-0 text-[22px] font-semibold">¿Borrar la categoría «{confirm.category.name}»?</h2>
            <p className="m-0 text-[15px] leading-relaxed text-muted">Sus transcripciones no se borran: pasan a «Sin categoría».</p>
            <div className="flex justify-end gap-2.5">
              <Button onClick={() => setConfirm(null)}>Cancelar</Button>
              <Button variant="danger" onClick={doDelete}>Borrar categoría</Button>
            </div>
          </>
        ) : confirm ? (
          <>
            <HeaderIconTrash />
            <h2 id="del-title" className="m-0 text-[22px] font-semibold">
              {confirm.ids.length === 1 ? '¿Borrar 1 transcripción?' : `¿Borrar ${confirm.ids.length} transcripciones?`}
            </h2>
            <p className="m-0 text-[15px] leading-relaxed text-muted">Se eliminan de tu computadora y no pasan por la Papelera. No se pueden recuperar.</p>
            <ul className="m-0 flex max-h-40 list-none flex-col gap-2 overflow-y-auto rounded-[20px] bg-panel px-[18px] py-3.5 font-mono text-[13px]">
              {confirm.titles.map((title, i) => <li key={i}>{title}</li>)}
            </ul>
            <div className="flex justify-end gap-2.5">
              <Button onClick={() => setConfirm(null)}>Cancelar</Button>
              <Button variant="danger" onClick={doDelete}>Borrar para siempre</Button>
            </div>
          </>
        ) : null}
      </Dialog>
    </>
  );
}

function HeaderIconTrash() {
  return (
    <div className="grid size-12 place-items-center rounded-2xl border-2 border-err text-err shadow-[0_0_20px_rgba(255,69,58,0.3)]">
      <Icon name="trash" size={22} />
    </div>
  );
}
