import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import ItemRow from '../components/ItemRow';
import { listItems, listLocations } from '../lib/stock';
import type { Item, Location } from '../lib/types';

export default function Space() {
  const { slug } = useParams();
  const [space, setSpace] = useState<Location | null | undefined>(undefined);
  const [items, setItems] = useState<Item[]>([]);

  const load = useCallback(async () => {
    const found = (await listLocations()).find((l) => l.slug === slug) ?? null;
    setSpace(found);
    if (found) setItems(await listItems({ locationId: found.id }));
  }, [slug]);

  useEffect(() => { load(); }, [load]);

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
