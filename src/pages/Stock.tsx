import { useCallback, useEffect, useState } from 'react';
import ItemRow from '../components/ItemRow';
import { listItems, listLocations } from '../lib/stock';
import type { Item, Location } from '../lib/types';

export default function Stock() {
  const [items, setItems] = useState<Item[]>([]);
  const [spaces, setSpaces] = useState<Location[]>([]);
  const [q, setQ] = useState('');
  const [space, setSpace] = useState('all');
  const load = useCallback(async () => {
    const [its, ls] = await Promise.all([listItems(), listLocations()]);
    setItems(its); setSpaces(ls);
  }, []);
  useEffect(() => { load(); }, [load]);

  const shown = items.filter((i) =>
    i.name.toLowerCase().includes(q.trim().toLowerCase()) &&
    (space === 'all' || (space === 'none' ? i.location_id === null : i.location_id === space)));

  return (
    <section className="stack">
      <h1>All stock</h1>
      <div className="row">
        <input type="search" placeholder="Search…" aria-label="Search stock" value={q} onChange={(e) => setQ(e.target.value)} />
        <select aria-label="Filter by space" value={space} onChange={(e) => setSpace(e.target.value)}>
          <option value="all">All spaces</option>
          <option value="none">To put away</option>
          {spaces.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </div>
      <p className="muted small">{shown.length} item{shown.length === 1 ? '' : 's'}</p>
      <ul className="items">{shown.map((i) => <ItemRow key={i.id} item={i} onChange={load} />)}</ul>
    </section>
  );
}
