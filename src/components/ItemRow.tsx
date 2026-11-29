import { Link } from 'react-router-dom';
import { markBinned, markFinished, useOne } from '../lib/stock';
import type { Item } from '../lib/types';
import ExpiryBadge from './ExpiryBadge';
import ItemPhoto from './ItemPhoto';

export function qtyLabel(item: Item) {
  return item.unit === 'item' ? `×${item.quantity}` : `${item.quantity} ${item.unit}`;
}

export default function ItemRow({ item, onChange, extra }: { item: Item; onChange(): void; extra?: React.ReactNode }) {
  const act = (fn: (i: Item) => Promise<unknown>) => async () => { await fn(item); onChange(); };
  return (
    <li className="item-row">
      <Link to={`/item/${item.id}`} className="item-main">
        <ItemPhoto src={item.image_url} />
        <div>
          <div className="item-name" data-testid="item-name">{item.name}</div>
          <div className="item-meta"><span className="qty">{qtyLabel(item)}</span> <ExpiryBadge item={item} /></div>
        </div>
      </Link>
      {extra}
      <div className="item-actions">
        <button aria-label={`Use one ${item.name}`} onClick={act(useOne)}>−1</button>
        <button aria-label={`Finished ${item.name}`} onClick={act(markFinished)}>Finished</button>
        <button aria-label={`Binned ${item.name}`} className="danger" onClick={act(markBinned)}>Binned</button>
      </div>
    </li>
  );
}
