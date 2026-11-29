import { useCallback, useEffect, useState } from 'react';
import LoadError from '../components/LoadError';
import ItemRow from '../components/ItemRow';
import { listItems, listLocations } from '../lib/stock';
import type { Item, Location } from '../lib/types';

export default function Stock() {
  const [items, setItems] = useState<Item[]>([]);
  const [spaces, setSpaces] = useState<Location[]>([]);
  const [q, setQ] = useState('');
  const [space, setSpace] = useState('all');
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try {
      const [its, ls] = await Promise.all([listItems(), listLocations()]);
      setItems(its); setSpaces(ls); setError(null);
    } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const shown = items.filter((i) =>
    i.name.toLowerCase().includes(q.trim().toLowerCase()) &&
    (space === 'all' || (space === 'none' ? i.location_id === null : i.location_id === space)));

  if (error) return <LoadError error={error} onRetry={load} />;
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
