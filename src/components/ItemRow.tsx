import { useState } from 'react';
import { Link } from 'react-router-dom';
import { markBinned, markFinished, useAmount } from '../lib/stock';
import type { Item } from '../lib/types';
import { formatQty, isCountUnit } from '../lib/units';
import ExpiryBadge from './ExpiryBadge';
import ItemPhoto from './ItemPhoto';
import UseSome from './UseSome';

export const qtyLabel = (item: Item) => formatQty(item.quantity, item.unit);

export default function ItemRow({ item, onChange, extra }: { item: Item; onChange(): void; extra?: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>) => {
    if (busy) return;
    setBusy(true);
    try { await fn(); } catch (e) { window.alert(`That didn't save: ${(e as Error).message}`); }
    setBusy(false); setOpen(false); onChange();
  };
  const counted = isCountUnit(item.unit);
  return (
    <li className="item-row">
      <Link to={`/item/${item.id}`} className="item-main">
        <ItemPhoto src={item.image_url} category={item.category} />
        <div>
          <div className="item-name" data-testid="item-name">{item.name}</div>
          <div className="item-meta"><span className="qty">{qtyLabel(item)}</span> <ExpiryBadge item={item} /></div>
        </div>
      </Link>
      {extra}
      {open ? (
        <UseSome item={item} onUse={(n) => run(() => useAmount(item, n))} onClose={() => setOpen(false)} />
      ) : (
        <div className="item-actions">
          {counted ? (
            <button aria-label={`Use one ${item.name}`} disabled={busy} onClick={() => run(() => useAmount(item, 1))}>−1</button>
          ) : (
            <button aria-label={`Use some ${item.name}`} disabled={busy} onClick={() => setOpen(true)}>Use some</button>
          )}
          <button aria-label={`Finished ${item.name}`} disabled={busy} onClick={() => run(() => markFinished(item))}>Finished</button>
          <button aria-label={`Binned ${item.name}`} disabled={busy} className="danger" onClick={() => run(() => markBinned(item))}>Binned</button>
        </div>
      )}
    </li>
  );
}
