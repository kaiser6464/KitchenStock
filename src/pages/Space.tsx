import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import LoadError from '../components/LoadError';
import ItemRow from '../components/ItemRow';
import { listItems, listLocations } from '../lib/stock';
import type { Item, Location } from '../lib/types';

export default function Space() {
  const { slug } = useParams();
  const [space, setSpace] = useState<Location | null | undefined>(undefined);
  const [items, setItems] = useState<Item[]>([]);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const found = (await listLocations()).find((l) => l.slug === slug) ?? null;
      if (found) setItems(await listItems({ locationId: found.id }));
      setSpace(found); setError(null);
    } catch (e) { setError((e as Error).message); }
  }, [slug]);

  useEffect(() => { load(); }, [load]);

  if (error) return <LoadError error={error} onRetry={load} />;
  if (space === undefined) return <p className="muted">Loading…</p>;
  if (space === null)
    return (
      <div className="centre">
        <h1>Space not found</h1>
        <p>This sticker points to a storage space that's been renamed or removed.</p>
        <Link to="/">Go home</Link>
      </div>
    );

  return (
    <section>
      <header className="page-head">
        <h1>{space.name}</h1>
        <div className="row">
          <Link className="button" to={`/stocktake/${space.slug}`}>Stock take</Link>
          <Link className="button primary" to={`/item/new?space=${space.slug}`}>+ Add</Link>
        </div>
      </header>
      {items.length === 0 ? (
        <p className="muted">Nothing in here yet.</p>
      ) : (
        <ul className="items">{items.map((i) => <ItemRow key={i.id} item={i} onChange={load} />)}</ul>
      )}
    </section>
  );
}
