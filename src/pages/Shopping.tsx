import { useCallback, useEffect, useState } from 'react';
import Icon from '../components/Icon';
import LoadError from '../components/LoadError';
import UnitSelect from '../components/UnitSelect';
import { useToday, weekStart } from '../lib/dates';
import { getPlan } from '../lib/meals';
import {
  addShopping, clearChecked, deleteShopping, ESSENTIALS, guessSection, listShopping, setChecked, subscribeShopping, updateShopping,
  type Section, type ShoppingItem,
} from '../lib/shopping';
import { formatQty } from '../lib/units';

const SECTIONS: { key: Section; name: string }[] = [{ key: 'food', name: 'Food' }, { key: 'household', name: 'Household' }];
const qtyText = (i: ShoppingItem) => (i.quantity === 1 && (!i.unit || i.unit === 'item') ? '' : formatQty(i.quantity, i.unit ?? 'item'));

function EditSheet({ item, onSave, onDelete, onClose }: { item: ShoppingItem; onSave(p: Partial<ShoppingItem>): void; onDelete(): void; onClose(): void }) {
  const [name, setName] = useState(item.name);
  const [qty, setQty] = useState(String(item.quantity));
  const [unit, setUnit] = useState(item.unit ?? 'item');
  const [section, setSection] = useState<Section>(item.section);
  const [err, setErr] = useState<string | null>(null);
  function save() {
    const q = Number(qty);
    if (!name.trim()) return setErr('Give it a name');
    if (!(q > 0)) return setErr('Enter a quantity');
    onSave({ name: name.trim(), quantity: q, unit, section });
  }
  return (
    <div className="scrim" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label="Edit item" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-handle" />
        <h2>Edit item</h2>
        <div className="stack">
          <label>Name<input value={name} onChange={(e) => setName(e.target.value)} /></label>
          <div className="row">
            <label>Quantity<input type="number" min={0} step="any" inputMode="decimal" value={qty} onChange={(e) => setQty(e.target.value)} /></label>
            <label>Unit<UnitSelect value={unit} onChange={setUnit} /></label>
          </div>
          <div className="row chips" role="radiogroup" aria-label="Section">
            {SECTIONS.map((s) => (
              <button key={s.key} role="radio" aria-checked={section === s.key} className={section === s.key ? 'chip-on' : ''} onClick={() => setSection(s.key)}>{s.name}</button>
            ))}
          </div>
          {err && <p className="error">{err}</p>}
          <div className="row">
            <button className="danger" onClick={onDelete}>Delete</button>
            <span style={{ flex: 1 }} />
            <button onClick={onClose}>Cancel</button>
            <button className="primary" onClick={save}>Save</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Shopping(props: { today?: Date }) {
  const today = useToday(props.today);
  const [items, setItems] = useState<ShoppingItem[] | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [planList, setPlanList] = useState<string[]>([]);
  const [editing, setEditing] = useState<ShoppingItem | null>(null);
  const [showEssentials, setShowEssentials] = useState(false);

  const load = useCallback(() => listShopping().then((x) => { setItems(x); setError(null); }, (e: Error) => setError(e.message)), []);
  useEffect(() => {
    load();
    const stop = subscribeShopping(load);
    const onVis = () => { if (document.visibilityState === 'visible') load(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { stop(); document.removeEventListener('visibilitychange', onVis); };
  }, [load]);
  useEffect(() => { getPlan(weekStart(today)).then((p) => setPlanList(Array.isArray(p?.shopping_list) ? p!.shopping_list : []), () => {}); }, [today]);

  async function act(fn: () => Promise<unknown>) {
    try { await fn(); await load(); } catch (e) { window.alert(`That didn't save: ${(e as Error).message}`); }
  }

  /** Add names; anything already waiting on the list gets its quantity bumped instead. */
  async function addNames(names: string[], section?: Section) {
    const current = items ?? [];
    const fresh: { name: string; section: Section }[] = [];
    await act(async () => {
      for (const n of names.map((s) => s.trim()).filter(Boolean)) {
        const existing = current.find((i) => !i.checked && i.name.toLowerCase() === n.toLowerCase());
        if (existing) await updateShopping(existing.id, { quantity: existing.quantity + 1 });
        else fresh.push({ name: n, section: section ?? guessSection(n) });
      }
      if (fresh.length) await addShopping(fresh);
    });
  }
  function onAdd(e: React.FormEvent) {
    e.preventDefault();
    const names = text.split(/\n|,/);
    setText('');
    addNames(names);
  }
  function less(i: ShoppingItem) {
    const step = i.unit && ['g', 'ml'].includes(i.unit) ? 100 : 1;
    if (i.quantity - step <= 0) {
      if (window.confirm(`Remove ${i.name} from the list?`)) act(() => deleteShopping(i.id));
      return;
    }
    act(() => updateShopping(i.id, { quantity: Math.round((i.quantity - step) * 100) / 100 }));
  }
  function more(i: ShoppingItem) {
    const step = i.unit && ['g', 'ml'].includes(i.unit) ? 100 : 1;
    act(() => updateShopping(i.id, { quantity: Math.round((i.quantity + step) * 100) / 100 }));
  }

  if (error && !items) return <LoadError error={error} onRetry={load} />;
  const toBuy = (items ?? []).filter((i) => !i.checked);
  const got = (items ?? []).filter((i) => i.checked);
  const onList = new Set((items ?? []).map((i) => i.name.toLowerCase()));
  const missingFromPlan = planList.filter((p) => !onList.has(p.toLowerCase()));

  const row = (i: ShoppingItem) => (
    <li key={i.id} className={`shop-row${i.checked ? ' got' : ''}`}>
      <input type="checkbox" className="tick" aria-label={i.name} checked={i.checked} onChange={(e) => act(() => setChecked(i.id, e.target.checked))} />
      <button className="shop-name" aria-label={`Edit ${i.name}`} onClick={() => setEditing(i)}>
        <span>{i.name}</span>
        <span className="shop-meta">
          {qtyText(i) && <span className="shop-qty">{qtyText(i)}</span>}
          {i.added_by && <span className="muted small">{i.added_by.startsWith('bethany') ? 'Bethany' : i.added_by === 'claude' ? 'Claude' : 'Phil'}</span>}
        </span>
      </button>
      {!i.checked && (
        <div className="stepper">
          <button className="icon-btn" aria-label={`Less ${i.name}`} onClick={() => less(i)}>−</button>
          <button className="icon-btn" aria-label={`More ${i.name}`} onClick={() => more(i)}>+</button>
        </div>
      )}
    </li>
  );

  return (
    <section className="stack">
      <h1>Shopping list</h1>
      <form onSubmit={onAdd} className="row">
        <input aria-label="Add to the list" placeholder="Add an item…" value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="primary">Add</button>
      </form>
      <div className="row">
        <button onClick={() => setShowEssentials((s) => !s)} aria-expanded={showEssentials}><Icon name="add" /> Household essentials</button>
        {missingFromPlan.length > 0 && (
          <button onClick={() => act(() => addShopping(missingFromPlan.map((n) => ({ name: n, section: guessSection(n) }))))}>Add this week’s plan list ({missingFromPlan.length})</button>
        )}
      </div>
      {showEssentials && (
        <div className="card chips essentials">
          {ESSENTIALS.map((e) => <button key={e} onClick={() => addNames([e], 'household')}>{e}</button>)}
        </div>
      )}
      {items === null ? <p className="muted">Loading…</p> : (
        <>
          {toBuy.length === 0 && got.length === 0 && <p className="muted">Nothing on the list. Add things as you run out — it shows on both phones.</p>}
          {SECTIONS.map((s) => {
            const list = toBuy.filter((i) => i.section === s.key);
            if (!list.length) return null;
            return (
              <section key={s.key} className="card" aria-label={s.name}>
                <h2>{s.name} ({list.length})</h2>
                <ul className="shop-list">{list.map(row)}</ul>
              </section>
            );
          })}
          {got.length > 0 && (
            <section className="card" aria-label="In the basket">
              <div className="page-head"><h2>In the basket ({got.length})</h2><button className="danger" onClick={() => act(clearChecked)}>Clear ticked</button></div>
              <ul className="shop-list">{got.map(row)}</ul>
            </section>
          )}
        </>
      )}
      {editing && (
        <EditSheet
          item={editing}
          onSave={(p) => { setEditing(null); act(() => updateShopping(editing.id, p)); }}
          onDelete={() => { setEditing(null); act(() => deleteShopping(editing.id)); }}
          onClose={() => setEditing(null)}
        />
      )}
    </section>
  );
}
