import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Icon from '../components/Icon';
import ItemPhoto from '../components/ItemPhoto';
import { formatUk } from '../lib/dates';
import { identifyShelf, type NewShelfItem, type SeenItem } from '../lib/identify';
import { findProductImage } from '../lib/productImage';
import { listItems, listLocations, markStocktaken, saveItem, setQuantity } from '../lib/stock';
import type { Item, Location } from '../lib/types';
import { formatQty } from '../lib/units';

const MAX = 6;
const FAIL: Record<string, string> = {
  offline: 'Couldn’t check the photos — there was no signal.',
  quota: 'Couldn’t check the photos — the free allowance is used up for today.',
  nothing_seen: 'Couldn’t recognise any food in those photos. Try closer shots with labels facing the camera.',
  not_configured: 'Photo checking isn’t set up yet.',
};

type Still = { item: Item; seen: SeenItem; applyCount: boolean; applyDate: boolean };
type Fresh = NewShelfItem & { key: number; on: boolean; image: string | null };
type Missing = { item: Item; gone: boolean };

export default function ShelfScan() {
  const { slug } = useParams();
  const nav = useNavigate();
  const [space, setSpace] = useState<Location | null | undefined>(undefined);
  const [items, setItems] = useState<Item[]>([]);
  const [photos, setPhotos] = useState<File[]>([]);
  const [phase, setPhase] = useState<'pick' | 'checking' | 'review' | 'failed' | 'saving'>('pick');
  const [why, setWhy] = useState('');
  const [still, setStill] = useState<Still[]>([]);
  const [fresh, setFresh] = useState<Fresh[]>([]);
  const [missing, setMissing] = useState<Missing[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const s = (await listLocations()).find((l) => l.slug === slug) ?? null;
      setSpace(s);
      if (s) setItems(await listItems({ locationId: s.id }));
    })().catch((e) => { setError((e as Error).message); setSpace(null); });
  }, [slug]);

  const previews = useMemo(() => photos.map((p) => URL.createObjectURL(p)), [photos]);
  useEffect(() => () => previews.forEach((u) => URL.revokeObjectURL(u)), [previews]);

  async function check() {
    setPhase('checking'); setError(null);
    const r = await identifyShelf(photos, items.map((i) => ({ id: i.id, name: i.name, quantity: i.quantity, unit: i.unit })));
    if (!r.ok) { setWhy(FAIL[r.reason] ?? 'Couldn’t check the photos. Try again in a moment.'); setPhase('failed'); return; }
    const byId = new Map(items.map((i) => [i.id, i]));
    setStill(r.seen.flatMap((s) => {
      const item = byId.get(s.id);
      if (!item) return [];
      const countDiffers = s.count != null && s.count !== item.quantity;
      const dateDiffers = !!s.expiry_date && s.expiry_date !== item.expiry_date;
      return [{ item, seen: s, applyCount: countDiffers, applyDate: dateDiffers }];
    }));
    const seenIds = new Set(r.seen.map((s) => s.id));
    setMissing(items.filter((i) => !seenIds.has(i.id)).map((item) => ({ item, gone: false })));
    const f = r.new.map((n, key) => ({ ...n, key, on: true, image: null }));
    setFresh(f);
    setPhase('review');
    for (const n of f) {
      findProductImage(n.name).then((img) => img && setFresh((rs) => rs.map((x) => (x.key === n.key && x.image === null ? { ...x, image: img } : x))));
    }
  }

  async function apply() {
    if (!space) return;
    setPhase('saving'); setError(null);
    try {
      for (const s of still) {
        if (s.applyCount && s.seen.count != null) await setQuantity(s.item, s.seen.count);
        if (s.applyDate && s.seen.expiry_date && !(s.applyCount && s.seen.count === 0)) {
          await saveItem({ id: s.item.id, name: s.item.name, expiry_date: s.seen.expiry_date, expiry_kind: s.seen.expiry_kind === 'none' ? 'best_before' : s.seen.expiry_kind });
        }
      }
      for (const n of fresh.filter((x) => x.on)) {
        await saveItem({
          name: n.name, quantity: n.quantity, unit: n.unit, location_id: space.id, source: 'manual',
          expiry_date: n.expiry_date, expiry_kind: n.expiry_date ? n.expiry_kind : 'none', category: n.category, image_url: n.image || null,
        });
      }
      for (const m of missing.filter((x) => x.gone)) await setQuantity(m.item, 0);
      await markStocktaken(space.id);
      nav(`/c/${space.slug}`, { replace: true });
    } catch (e) {
      setError((e as Error).message); setPhase('review');
    }
  }

  if (space === undefined) return <p className="muted">Loading…</p>;
  if (space === null) return <div className="centre"><h1>Space not found</h1><Link to="/">Go home</Link></div>;

  const changes = still.filter((s) => s.applyCount || s.applyDate).length + fresh.filter((f) => f.on).length + missing.filter((m) => m.gone).length;

  return (
    <section className="stack">
      <p className="muted small">Scan · {space.name}</p>
      <h1>Scan this cupboard</h1>

      {(phase === 'pick' || phase === 'failed') && (
        <>
          {phase === 'failed' && <div className="card stack"><p className="error">{why}</p><button className="primary" onClick={check}>Try again</button></div>}
          <p className="muted small">Take up to {MAX} photos — one per shelf, or take things out and photograph them. Labels and dates facing the camera work best.</p>
          {photos.length > 0 && (
            <div className="thumbs">
              {previews.map((u, i) => (
                <div key={u + i} className="thumb">
                  <img src={u} alt={`Photo ${i + 1}`} />
                  <button className="icon-btn" aria-label={`Remove photo ${i + 1}`} onClick={() => setPhotos((ps) => ps.filter((_, j) => j !== i))}>✕</button>
                </div>
              ))}
            </div>
          )}
          {photos.length > 0 && <p className="small">{photos.length} photo{photos.length === 1 ? '' : 's'}</p>}
          {photos.length < MAX && (
            <label className={`button big${photos.length ? '' : ' primary'}`}>
              <Icon name="photo_camera" /> {photos.length ? 'Add another photo' : 'Take a photo'}
              <input type="file" accept="image/*" capture="environment" hidden
                onChange={(e) => { const f = e.target.files?.[0]; if (f) setPhotos((ps) => [...ps, f].slice(0, MAX)); e.target.value = ''; }} />
            </label>
          )}
          {photos.length > 0 && <button className="primary big" onClick={check}>Check these photos</button>}
          <Link className="button" to={`/stocktake/${space.slug}`}>Back to stock take</Link>
        </>
      )}

      {(phase === 'checking' || phase === 'saving') && (
        <div className="card centre"><div className="spinner" /><p>{phase === 'checking' ? 'Looking at your photos…' : 'Saving changes…'}</p></div>
      )}

      {phase === 'review' && (
        <>
          <section className="card" aria-label="Still there">
            <h2>✓ Still there ({still.length})</h2>
            {still.length === 0 && <p className="muted small">None of the listed items were spotted.</p>}
            <ul className="items">
              {still.map((s, i) => (
                <li key={s.item.id} className="item-row" role="group" aria-label={s.item.name}>
                  <div className="item-main"><ItemPhoto src={s.item.image_url} category={s.item.category} /><div><div className="item-name">{s.item.name}</div><div className="muted small">{formatQty(s.item.quantity, s.item.unit)}</div></div></div>
                  {s.seen.count != null && s.seen.count !== s.item.quantity && (
                    <label className="check-line"><input type="checkbox" checked={s.applyCount} onChange={(e) => setStill((xs) => xs.map((x, j) => (j === i ? { ...x, applyCount: e.target.checked } : x)))} />
                      Update amount to {s.seen.count}</label>
                  )}
                  {s.seen.expiry_date && s.seen.expiry_date !== s.item.expiry_date && (
                    <label className="check-line"><input type="checkbox" checked={s.applyDate} onChange={(e) => setStill((xs) => xs.map((x, j) => (j === i ? { ...x, applyDate: e.target.checked } : x)))} />
                      Update date to {formatUk(s.seen.expiry_date)}{s.item.expiry_date ? ` (was ${formatUk(s.item.expiry_date)})` : ''}</label>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section className="card" aria-label="New">
            <h2>+ New ({fresh.length})</h2>
            {fresh.length === 0 && <p className="muted small">Nothing new spotted.</p>}
            <ul className="items">
              {fresh.map((n) => (
                <li key={n.key} className={`item-row ${n.on ? '' : 'gone'}`} role="group" aria-label={n.name}>
                  <div className="item-main">
                    <ItemPhoto src={n.image} category={n.category} />
                    <div><div className="item-name">{n.name}</div>
                      <div className="muted small">{formatQty(n.quantity, n.unit)}{n.expiry_date ? ` · ${n.expiry_kind === 'use_by' ? 'Use by' : 'Best before'} ${formatUk(n.expiry_date)}` : ''}</div></div>
                  </div>
                  <label className="check-line"><input type="checkbox" checked={n.on} onChange={(e) => setFresh((xs) => xs.map((x) => (x.key === n.key ? { ...x, on: e.target.checked } : x)))} /> Add to {space.name}</label>
                </li>
              ))}
            </ul>
          </section>

          <section className="card" aria-label="Not spotted">
            <h2>? Not spotted ({missing.length})</h2>
            {missing.length > 0 && <p className="muted small">These might just be hidden. Tick only the ones that are really used up.</p>}
            <ul className="items">
              {missing.map((m, i) => (
                <li key={m.item.id} className="item-row" role="group" aria-label={m.item.name}>
                  <div className="item-main"><ItemPhoto src={m.item.image_url} category={m.item.category} /><div className="item-name">{m.item.name}</div></div>
                  <label className="check-line"><input type="checkbox" checked={m.gone} onChange={(e) => setMissing((xs) => xs.map((x, j) => (j === i ? { ...x, gone: e.target.checked } : x)))} /> Gone</label>
                </li>
              ))}
            </ul>
          </section>

          {error && <p className="error">Couldn’t save everything — {error}. Tap Apply again.</p>}
          <button className="primary big" onClick={apply}>Apply changes{changes ? ` (${changes})` : ''}</button>
          <button className="big" onClick={() => setPhase('pick')}>Back to photos</button>
        </>
      )}
    </section>
  );
}
