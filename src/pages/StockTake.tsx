import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ItemPhoto from '../components/ItemPhoto';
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
  const [qaQty, setQaQty] = useState(1);
  const [qaExpiry, setQaExpiry] = useState('');
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    listLocations().then((ls) => setSpaces(slug ? ls.filter((l) => l.slug === slug) : ls));
  }, [slug]);

  const space = spaces?.[idx];
  const loadItems = useCallback(async () => {
    if (!space) return;
    const its = await listItems({ locationId: space.id });
    setItems(its);
    setCounts(Object.fromEntries(its.map((i) => [i.id, i.quantity])));
  }, [space]);
  useEffect(() => { loadItems(); }, [loadItems]);

  if (spaces === null) return <p className="muted">Loading…</p>;
  if (!space) return (<div className="centre"><h1>Space not found</h1><Link to="/">Go home</Link></div>);

  const isLast = idx === spaces.length - 1;
  const bump = (id: string, d: number) => setCounts((c) => ({ ...c, [id]: Math.max(0, (c[id] ?? 0) + d) }));

  async function quickAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!qaName.trim() || !space) return;
    await saveItem({
      name: qaName.trim(), quantity: Math.max(0, qaQty) || 1, location_id: space.id, source: 'manual',
      expiry_date: qaExpiry || null, expiry_kind: qaExpiry ? 'best_before' : 'none',
    });
    setQaName(''); setQaQty(1); setQaExpiry('');
    nameRef.current?.focus();
    loadItems();
  }

  async function saveSpace() {
    for (const it of items) {
      const n = counts[it.id];
      if (n !== undefined && n !== it.quantity) await setQuantity(it, n);
    }
    await markStocktaken(space!.id);
  }

  async function next() {
    await saveSpace();
    if (isLast) nav(slug ? `/c/${slug}` : '/');
    else setIdx(idx + 1);
  }

  return (
    <section className="stack">
      <p className="muted small">Stock take{spaces.length > 1 ? ` · ${idx + 1} of ${spaces.length}` : ''}</p>
      <h1>{space.name}</h1>
      <ul className="items">
        {items.map((i) => (
          <li key={i.id} className={`item-row ${counts[i.id] === 0 ? 'gone' : ''}`}>
            <div className="item-main"><ItemPhoto src={i.image_url} /><div className="item-name">{i.name}</div></div>
            <div className="stepper">
              <button aria-label={`Less ${i.name}`} onClick={() => bump(i.id, -1)}>−</button>
              <input aria-label={`Quantity of ${i.name}`} type="number" min={0} inputMode="decimal" value={counts[i.id] ?? 0}
                onChange={(e) => setCounts((c) => ({ ...c, [i.id]: Math.max(0, Number(e.target.value)) }))} />
              <button aria-label={`More ${i.name}`} onClick={() => bump(i.id, 1)}>+</button>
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
          <input aria-label="Quick add quantity" type="number" min={1} inputMode="decimal" value={qaQty} onChange={(e) => setQaQty(Number(e.target.value))} />
          <input aria-label="Quick add expiry (optional)" type="date" value={qaExpiry} onChange={(e) => setQaExpiry(e.target.value)} />
          <button type="submit" className="primary">Add</button>
        </div>
      </form>
      <button className="primary big" onClick={next}>{isLast ? 'Finish' : 'Next space'}</button>
    </section>
  );
}
