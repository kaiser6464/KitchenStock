import { useCallback, useEffect, useState } from 'react';
import LoadError from '../components/LoadError';
import { useToday, weekStart } from '../lib/dates';
import { getPlan } from '../lib/meals';
import { addShopping, clearChecked, listShopping, setChecked, subscribeShopping, type ShoppingItem } from '../lib/shopping';

export default function Shopping(props: { today?: Date }) {
  const today = useToday(props.today);
  const [items, setItems] = useState<ShoppingItem[] | null>(null);
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [planList, setPlanList] = useState<string[]>([]);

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
  async function add(e: React.FormEvent) {
    e.preventDefault();
    const names = text.split(/\n|,/).map((s) => s.trim()).filter(Boolean);
    if (!names.length) return;
    setText('');
    await act(() => addShopping(names));
  }

  if (error && !items) return <LoadError error={error} onRetry={load} />;
  const toBuy = (items ?? []).filter((i) => !i.checked);
  const got = (items ?? []).filter((i) => i.checked);
  const onList = new Set((items ?? []).map((i) => i.name.toLowerCase()));
  const missingFromPlan = planList.filter((p) => !onList.has(p.toLowerCase()));

  const row = (i: ShoppingItem) => (
    <li key={i.id} className={`shop-row${i.checked ? ' got' : ''}`}>
      <label className="check-line">
        <input type="checkbox" aria-label={i.name} checked={i.checked} onChange={(e) => act(() => setChecked(i.id, e.target.checked))} />
        <span>{i.name}</span>
      </label>
      {i.added_by && <span className="muted small">{i.added_by.startsWith('bethany') ? 'Bethany' : 'Phil'}</span>}
    </li>
  );

  return (
    <section className="stack">
      <h1>Shopping list</h1>
      <form onSubmit={add} className="row">
        <input aria-label="Add to the list" placeholder="Add an item…" value={text} onChange={(e) => setText(e.target.value)} />
        <button type="submit" className="primary">Add</button>
      </form>
      {missingFromPlan.length > 0 && (
        <button onClick={() => act(() => addShopping(missingFromPlan))}>Add this week’s plan list ({missingFromPlan.length})</button>
      )}
      {items === null ? <p className="muted">Loading…</p> : (
        <>
          {toBuy.length === 0 && got.length === 0 && <p className="muted">Nothing on the list. Add things as you run out — it shows on both phones.</p>}
          <ul className="shop-list">{toBuy.map(row)}</ul>
          {got.length > 0 && (
            <div className="card">
              <div className="page-head"><h2>In the basket ({got.length})</h2><button className="danger" onClick={() => act(clearChecked)}>Clear ticked</button></div>
              <ul className="shop-list">{got.map(row)}</ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
