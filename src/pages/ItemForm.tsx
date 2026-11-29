import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { rememberProduct } from '../lib/barcode';
import ItemPhoto from '../components/ItemPhoto';
import UnitSelect from '../components/UnitSelect';
import { addDays, addMonths } from '../lib/dates';
import { uploadItemPhoto } from '../lib/photos';
import { getItem, listLocations, saveItem, setItemPhoto } from '../lib/stock';
import type { ExpiryKind, Item, Location } from '../lib/types';

export default function ItemForm({ today = new Date() }: { today?: Date }) {
  const { id } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const routeState = (useLocation().state ?? {}) as { prefill?: Partial<Item>; photo?: File; newProduct?: boolean };
  const [barcode, setBarcode] = useState<string | null>(routeState.prefill?.barcode ?? null);
  const [spaces, setSpaces] = useState<Location[]>([]);
  const [existing, setExisting] = useState<Item | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('item');
  const [locationId, setLocationId] = useState<string>('');
  const [expiryKind, setExpiryKind] = useState<ExpiryKind>('use_by');
  const [expiry, setExpiry] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [photo, setPhoto] = useState<File | null>(routeState.photo ?? null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const preview = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  useEffect(() => {
    (async () => {
      try {
        const ls = await listLocations();
        setSpaces(ls);
        if (id) {
          const it = await getItem(id);
          if (!it) return setNotFound(true);
          setExisting(it);
          setName(it.needs_identify ? '' : it.name); setQuantity(String(it.quantity)); setUnit(it.unit); setBarcode(it.barcode);
          setLocationId(it.location_id ?? ''); setExpiryKind(it.expiry_kind === 'none' ? 'use_by' : it.expiry_kind);
          setExpiry(it.expiry_date ?? ''); setImageUrl(it.image_url);
        } else {
          const pre = ls.find((l) => l.slug === params.get('space'));
          if (pre) setLocationId(pre.id);
          const p = routeState.prefill;
          if (p) {
            if (p.name) setName(p.name);
            if (p.quantity) setQuantity(String(p.quantity));
            if (p.unit) setUnit(p.unit);
            if (p.image_url) setImageUrl(p.image_url);
            if (p.expiry_date) { setExpiry(p.expiry_date); if (p.expiry_kind && p.expiry_kind !== 'none') setExpiryKind(p.expiry_kind); }
          }
        }
      } catch (e) { setError((e as Error).message); }
    })();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, params]);

  if (notFound)
    return (<div className="centre"><h1>Item not found</h1><p>It may have been removed.</p><Link to="/">Go home</Link></div>);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError('Name is required');
    const qty = quantity.trim() === '' ? NaN : Number(quantity);
    if (!Number.isFinite(qty) || qty < 0) return setError('Enter a quantity');
    setBusy(true);
    try {
      const saved = await saveItem({
        ...(existing ? { id: existing.id } : {}),
        name: name.trim(),
        quantity: qty,
        status: qty > 0 ? 'in_stock' : 'finished',
        unit,
        location_id: locationId || null,
        expiry_kind: expiry ? expiryKind : 'none',
        expiry_date: expiry || null,
        image_url: imageUrl,
        barcode,
        needs_identify: false,
      });
      if (barcode && routeState.newProduct) {
        await rememberProduct({ barcode, name: name.trim(), quantity: qty, unit, image_url: imageUrl, source: 'manual' });
      }
      setExisting(saved);
      if (photo) {
        const path = await uploadItemPhoto(saved.id, photo);
        await setItemPhoto(saved.id, path);
        setPhoto(null); setImageUrl(path);
      }
      nav(-1);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="stack form">
      <h1>{existing ? (existing.needs_identify ? 'What is this?' : 'Edit item') : 'Add item'}</h1>
      {routeState.newProduct && <p className="notice">New product — type it in once and the app will remember this barcode.</p>}
      {routeState.photo && !existing && <p className="notice">Filled in from your photo. Check it looks right.</p>}
      <div className="photo-pick">
        {preview ? <img className="photo" src={preview} alt="" width={96} height={96} /> : <ItemPhoto src={imageUrl} size={96} />}
        <label className="button">
          Take / choose photo
          <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </label>
        {(photo || imageUrl) && <button type="button" onClick={() => { setPhoto(null); setImageUrl(null); }}>Remove photo</button>}
      </div>
      <label>Name<input value={name} onChange={(e) => setName(e.target.value)} autoFocus={!existing} /></label>
      <div className="row">
        <label>Quantity<input type="number" min={0} step="any" inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value)} /></label>
        <label>Unit<UnitSelect value={unit} onChange={setUnit} /></label>
      </div>
      <label>Space
        <select value={locationId} onChange={(e) => setLocationId(e.target.value)}>
          <option value="">To put away</option>
          {spaces.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      <div className="row">
        <label>Type
          <select value={expiryKind} onChange={(e) => setExpiryKind(e.target.value as ExpiryKind)}>
            <option value="use_by">Use by</option>
            <option value="best_before">Best before</option>
          </select>
        </label>
        <label>Expiry date<input type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} /></label>
      </div>
      <div className="row chips">
        <button type="button" onClick={() => setExpiry(addDays(today, 3))}>+3d</button>
        <button type="button" onClick={() => setExpiry(addDays(today, 7))}>+1w</button>
        <button type="button" onClick={() => setExpiry(addMonths(today, 1))}>+1m</button>
        <button type="button" onClick={() => setExpiry('')}>No date</button>
      </div>
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button type="button" onClick={() => nav(-1)}>Cancel</button>
        <button type="submit" className="primary" disabled={busy}>Save</button>
      </div>
    </form>
  );
}
