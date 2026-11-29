import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ItemPhoto from '../components/ItemPhoto';
import UnitSelect from '../components/UnitSelect';
import Icon from '../components/Icon';
import { isCountUnit } from '../lib/units';
import { listItems, listLocations, markStocktaken, saveItem, setQuantity } from '../lib/stock';
import type { Item, Location } from '../lib/types';

export default function StockTake() {
  const { slug } = useParams();
  const nav = useNavigate();
  const [spaces, setSpaces] = useState<Location[] | null>(null);
  const [idx, setIdx] = useState(0);
  const [items, setItems] = useState<Item[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [qaName, setQaName] = useState('');
  const [qaQty, setQaQty] = useState('1');
  const [qaUnit, setQaUnit] = useState('item');
  const [qaExpiry, setQaExpiry] = useState('');
  const nameRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listLocations().then((ls) => setSpaces(slug ? ls.filter((l) => l.slug === slug) : ls));
  }, [slug]);

  const space = spaces?.[idx];
  const spaceId = space?.id;
  // Load a space's items. keepCounts preserves numbers already adjusted (e.g. after a quick-add).
  const loadItems = useCallback(async (keepCounts = false) => {
    if (!spaceId) return;
    try {
      const its = await listItems({ locationId: spaceId });
      if (spaceRef.current !== spaceId) return; // a newer space is showing
      setItems(its);
      setCounts((prev) => Object.fromEntries(its.map((i) => [i.id, keepCounts && i.id in prev ? prev[i.id] : i.quantity])));
      setLoadedFor(spaceId);
    } catch (e) { setError((e as Error).message); }
  }, [spaceId]);
  const spaceRef = useRef<string | undefined>(undefined);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  useEffect(() => { spaceRef.current = spaceId; setItems([]); setCounts({}); setLoadedFor(null); loadItems(); }, [spaceId, loadItems]);

  if (spaces === null) return <p className="muted">Loading…</p>;
  if (!space) return (<div className="centre"><h1>Space not found</h1><Link to="/">Go home</Link></div>);

  const isLast = idx === spaces.length - 1;
  const bump = (id: string, d: number) => setCounts((c) => ({ ...c, [id]: Math.max(0, (Number.isNaN(c[id]) ? 0 : c[id] ?? 0) + d) }));

  async function quickAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!qaName.trim() || !space) return;
    try { await saveItem({
      name: qaName.trim(), quantity: Number(qaQty) > 0 ? Number(qaQty) : 1, unit: qaUnit, location_id: space.id, source: 'manual',
      expiry_date: qaExpiry || null, expiry_kind: qaExpiry ? 'best_before' : 'none',
    }); } catch (err) { setError((err as Error).message); return; }
    setQaName(''); setQaQty('1'); setQaExpiry('');
    nameRef.current?.focus();
    loadItems(true);
  }

  async function saveSpace() {
    for (const it of items) {
      const n = counts[it.id];
      if (n !== undefined && !Number.isNaN(n) && n !== it.quantity) await setQuantity(it, n);
    }
    await markStocktaken(space!.id);
  }

  async function next() {
    if (busy || loadedFor !== space!.id) return;
    setBusy(true);
    try {
      await saveSpace();
      setError(null);
      if (isLast) nav(slug ? `/c/${slug}` : '/');
      else setIdx(idx + 1);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="stack">
      <p className="muted small">Stock take{spaces.length > 1 ? ` · ${idx + 1} of ${spaces.length}` : ''}</p>
      <div className="page-head">
        <h1>{space.name}</h1>
        <Link className="button" to={`/stocktake/${space.slug}/scan`}><Icon name="photo_camera" />Scan with photos</Link>
      </div>
      <ul className="items">
        {items.map((i) => (
          <li key={i.id} className={`item-row ${counts[i.id] === 0 ? 'gone' : ''}`}>
            <div className="item-main"><ItemPhoto src={i.image_url} category={i.category} /><div className="item-name">{i.name}</div></div>
            <div className="stepper">
              {isCountUnit(i.unit) && <button aria-label={`Less ${i.name}`} onClick={() => bump(i.id, -1)}>−</button>}
              <input aria-label={`Quantity of ${i.name}`} type="number" min={0} step="any" inputMode="decimal"
                value={Number.isNaN(counts[i.id]) ? '' : counts[i.id] ?? 0}
                onChange={(e) => setCounts((c) => ({ ...c, [i.id]: e.target.value === '' ? NaN : Math.max(0, Number(e.target.value)) }))} />
              {isCountUnit(i.unit) ? <button aria-label={`More ${i.name}`} onClick={() => bump(i.id, 1)}>+</button> : <span className="muted">{i.unit}</span>}
              <button aria-label={`Gone ${i.name}`} className="danger" onClick={() => setCounts((c) => ({ ...c, [i.id]: 0 }))}>Gone</button>
            </div>
          </li>
        ))}
        {items.length === 0 && <li className="muted">Nothing recorded here yet. Add what you can see below.</li>}
      </ul>
      <form onSubmit={quickAdd} className="card quick-add">
        <h2>Quick add</h2>
        <input ref={nameRef} aria-label="Quick add name" placeholder="e.g. Chopped tomatoes" value={qaName} onChange={(e) => setQaName(e.target.value)} />
        <div className="row">
          <input aria-label="Quick add quantity" type="number" min={0} step="any" inputMode="decimal" value={qaQty} onChange={(e) => setQaQty(e.target.value)} />
          <UnitSelect label="Quick add unit" value={qaUnit} onChange={setQaUnit} />
          <input aria-label="Quick add expiry (optional)" type="date" value={qaExpiry} onChange={(e) => setQaExpiry(e.target.value)} />
          <button type="submit" className="primary">Add</button>
        </div>
      </form>
      {error && <p className="error">Couldn't save — {error}</p>}
      <button className="primary big" onClick={next} disabled={busy || loadedFor !== space.id}>{isLast ? 'Finish' : 'Next space'}</button>
    </section>
  );
}
