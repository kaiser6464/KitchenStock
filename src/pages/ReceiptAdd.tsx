import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import UnitSelect from '../components/UnitSelect';
import ItemPhoto from '../components/ItemPhoto';
import { findProductImage } from '../lib/productImage';
import { addDays, addMonths } from '../lib/dates';
import { identifyReceipt, type ReceiptLine } from '../lib/identify';
import { listLocations, saveItem } from '../lib/stock';
import type { ExpiryKind, Location } from '../lib/types';

type Row = { key: number; on: boolean; name: string; quantity: string; unit: string; locationId: string; expiry: string; kind: ExpiryKind; image: string | null; category: string };
type Phase = 'pick' | 'reading' | 'review' | 'failed' | 'saving';

const FAIL: Record<string, string> = {
  unreadable: 'Couldn’t read that receipt. Try a flatter, well-lit photo with the whole receipt in shot.',
  offline: 'Couldn’t read that receipt — there was no signal.',
  quota: 'Couldn’t read that receipt — the free allowance is used up for today.',
  too_big: 'Couldn’t read that receipt — the PDF is too large (over 5 MB).',
  not_configured: 'Couldn’t read that receipt — photo reading isn’t set up yet.',
};

export default function ReceiptAdd({ today = new Date() }: { today?: Date }) {
  const nav = useNavigate();
  const [spaces, setSpaces] = useState<Location[]>([]);
  const [phase, setPhase] = useState<Phase>('pick');
  const [file, setFile] = useState<File | null>(null);
  const [why, setWhy] = useState('');
  const [rows, setRows] = useState<Row[]>([]);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { listLocations().then(setSpaces).catch(() => {}); }, []);

  async function read(f: File) {
    setFile(f); setPhase('reading'); setError(null);
    const ls = spaces.length ? spaces : await listLocations().catch(() => [] as Location[]);
    const r = await identifyReceipt(f, ls.map((s) => s.name));
    if (!r.ok) { setWhy(FAIL[r.reason] ?? FAIL.unreadable); setPhase('failed'); return; }
    setRows(r.items.map((it: ReceiptLine, key) => ({
      key, on: it.is_food, name: it.name, quantity: String(it.quantity), unit: it.unit,
      locationId: ls.find((s) => s.name === it.space)?.id ?? '',
      expiry: it.expiry_date ?? '', kind: it.expiry_kind === 'none' ? 'use_by' : it.expiry_kind,
      image: null, category: it.category ?? 'other',
    })));
    setPhase('review');
    // Look up product photos a few at a time; rows show their food-type icon until (unless) one is found.
    const lines = r.items.map((it, key) => ({ key, name: it.name, food: it.is_food }));
    const queue = lines.filter((l) => l.food);
    const worker = async () => {
      for (let l = queue.shift(); l; l = queue.shift()) {
        const found = await findProductImage(l.name);
        if (found) setRows((rs) => rs.map((row) => (row.key === l!.key && row.image === null ? { ...row, image: found } : row)));
      }
    };
    await Promise.all([worker(), worker(), worker()]);
  }

  const set = (key: number, patch: Partial<Row>) => setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const chosen = rows.filter((r) => r.on && r.name.trim());

  async function addAll() {
    setPhase('saving'); setError(null);
    const done: number[] = [];
    try {
      for (const r of chosen) {
        const q = Number(r.quantity);
        await saveItem({
          name: r.name.trim(), quantity: q > 0 ? q : 1, unit: r.unit, source: 'manual',
          location_id: r.locationId || null,
          expiry_date: r.expiry || null, expiry_kind: r.expiry ? r.kind : 'none',
          image_url: r.image || null, category: r.category,
        });
        done.push(r.key);
      }
      nav('/', { replace: true });
    } catch (e) {
      // Drop the lines that did save so a retry doesn't add them twice.
      setRows((rs) => rs.filter((r) => !done.includes(r.key)));
      setError((e as Error).message); setPhase('review');
    }
  }

  return (
    <section className="stack">
      <h1>Scan a receipt</h1>

      {(phase === 'pick' || phase === 'failed') && (
        <>
          {phase === 'failed' && (
            <div className="card stack">
              <p className="error">{why}</p>
              {file && <button className="primary" onClick={() => read(file)}>Try again</button>}
            </div>
          )}
          <label className="button primary big">
            <Icon name="photo_camera" /> Photograph receipt
            <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) read(f); e.target.value = ''; }} />
          </label>
          <label className="button big">
            Choose a photo or PDF
            <input type="file" accept="image/*,application/pdf" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) read(f); e.target.value = ''; }} />
          </label>
          <p className="muted small">Lay the receipt flat in good light. Ocado delivery receipts (PDF) include use-by dates, which are filled in for you.</p>
        </>
      )}

      {(phase === 'reading' || phase === 'saving') && (
        <div className="card centre"><div className="spinner" /><p>{phase === 'reading' ? 'Reading your receipt…' : `Adding ${chosen.length} items…`}</p></div>
      )}

      {phase === 'review' && (
        <>
          <p className="muted small">Untick anything you don’t want to track. Pick where each thing goes and add expiry dates if you like.</p>
          <ul className="items">
            {rows.map((r) => (
              <li key={r.key} className={`item-row receipt-row ${r.on ? '' : 'gone'}`} role="group" aria-label={r.name}>
                <div className="row">
                  <ItemPhoto src={r.image || null} category={r.category} size={48} alt={`Photo of ${r.name}`} />
                  {r.image && <button type="button" className="icon-btn danger" aria-label={`Remove photo for ${r.name}`} onClick={() => set(r.key, { image: '' })}>✕</button>}
                  <input type="checkbox" className="tick" aria-label={`Add ${r.name}`} checked={r.on} onChange={(e) => set(r.key, { on: e.target.checked })} />
                  <input aria-label="Name" value={r.name} onChange={(e) => set(r.key, { name: e.target.value })} />
                </div>
                {r.on && (
                  <>
                    <div className="row">
                      <input aria-label="Quantity" type="number" min={0} step="any" inputMode="decimal" className="qty-input" value={r.quantity} onChange={(e) => set(r.key, { quantity: e.target.value })} />
                      <UnitSelect value={r.unit} onChange={(u) => set(r.key, { unit: u })} />
                      <select aria-label="Space" value={r.locationId} onChange={(e) => set(r.key, { locationId: e.target.value })}>
                        <option value="">To put away</option>
                        {spaces.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                      </select>
                    </div>
                    <div className="row">
                      <select aria-label="Date type" value={r.kind} onChange={(e) => set(r.key, { kind: e.target.value as ExpiryKind })}>
                        <option value="use_by">Use by</option>
                        <option value="best_before">Best before</option>
                      </select>
                      <input aria-label="Expiry date" type="date" value={r.expiry} onChange={(e) => set(r.key, { expiry: e.target.value })} />
                    </div>
                    <div className="row chips">
                      <button type="button" onClick={() => set(r.key, { expiry: addDays(today, 3) })}>+3d</button>
                      <button type="button" onClick={() => set(r.key, { expiry: addDays(today, 7) })}>+1w</button>
                      <button type="button" onClick={() => set(r.key, { expiry: addMonths(today, 1) })}>+1m</button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
          {error && <p className="error">Some items didn’t save — {error}. Tap Add again to retry the rest.</p>}
          <button className="primary big" disabled={chosen.length === 0} onClick={addAll}>Add {chosen.length} item{chosen.length === 1 ? '' : 's'}</button>
          <Link className="button" to="/">Cancel</Link>
        </>
      )}
    </section>
  );
}
