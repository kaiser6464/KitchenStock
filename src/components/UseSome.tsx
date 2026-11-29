import { useState } from 'react';
import { amountHint, formatQty, fractionOf, parseAmount } from '../lib/units';
import type { Item } from '../lib/types';

export default function UseSome({ item, onUse, onClose }: { item: Item; onUse(amount: number): void; onClose(): void }) {
  const [text, setText] = useState('');
  const [bad, setBad] = useState(false);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const n = parseAmount(text, item.unit);
    if (n === null) return setBad(true);
    onUse(Math.min(n, item.quantity));
  };
  return (
    <div className="use-some" role="group" aria-label={`Use some ${item.name}`}>
      <div className="muted small">{formatQty(item.quantity, item.unit)} left</div>
      <div className="row">
        <button type="button" onClick={() => onUse(fractionOf(item.quantity, item.unit, 0.25))}>¼</button>
        <button type="button" onClick={() => onUse(fractionOf(item.quantity, item.unit, 0.5))}>½</button>
        <button type="button" onClick={() => onUse(item.quantity)}>All</button>
      </div>
      <form className="row" onSubmit={submit}>
        <input aria-label="Amount used" inputMode="decimal" placeholder={amountHint(item.unit)} value={text}
          onChange={(e) => { setText(e.target.value); setBad(false); }} />
        <button type="submit" className="primary">Use</button>
        <button type="button" onClick={onClose}>Cancel</button>
      </form>
      {bad && <p className="error small">Try an amount, {amountHint(item.unit)}</p>}
    </div>
  );
}
