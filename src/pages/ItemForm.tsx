import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import ItemPhoto from '../components/ItemPhoto';
import { addDays, addMonths } from '../lib/dates';
import { uploadItemPhoto } from '../lib/photos';
import { getItem, listLocations, saveItem } from '../lib/stock';
import type { ExpiryKind, Item, Location } from '../lib/types';

export default function ItemForm({ today = new Date() }: { today?: Date }) {
  const { id } = useParams();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [spaces, setSpaces] = useState<Location[]>([]);
  const [existing, setExisting] = useState<Item | null>(null);
  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [unit, setUnit] = useState('item');
  const [locationId, setLocationId] = useState<string>('');
  const [expiryKind, setExpiryKind] = useState<ExpiryKind>('use_by');
  const [expiry, setExpiry] = useState('');
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const ls = await listLocations();
      setSpaces(ls);
      if (id) {
        const it = await getItem(id);
        if (it) {
          setExisting(it);
          setName(it.name); setQuantity(it.quantity); setUnit(it.unit);
          setLocationId(it.location_id ?? ''); setExpiryKind(it.expiry_kind);
          setExpiry(it.expiry_date ?? ''); setImageUrl(it.image_url);
        }
      } else {
        const pre = ls.find((l) => l.slug === params.get('space'));
        if (pre) setLocationId(pre.id);
      }
    })();
  }, [id, params]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError('Name is required');
    setBusy(true);
    try {
      const saved = await saveItem({
        ...(existing ? { id: existing.id } : {}),
        name: name.trim(),
        quantity: Math.max(0, quantity || 0),
        status: (quantity || 0) > 0 ? 'in_stock' : 'finished',
        unit: unit.trim() || 'item',
        location_id: locationId || null,
        expiry_kind: expiry ? expiryKind : 'none',
        expiry_date: expiry || null,
        image_url: imageUrl,
      });
      setExisting(saved);
      if (photo) {
        const path = await uploadItemPhoto(saved.id, photo);
        await saveItem({ id: saved.id, name: saved.name, image_url: path });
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
      <h1>{existing ? 'Edit item' : 'Add item'}</h1>
      <div className="photo-pick">
        {photo ? <img className="photo" src={URL.createObjectURL(photo)} alt="" width={96} height={96} /> : <ItemPhoto src={imageUrl} size={96} />}
        <label className="button">
          Take / choose photo
          <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
        </label>
        {(photo || imageUrl) && <button type="button" onClick={() => { setPhoto(null); setImageUrl(null); }}>Remove photo</button>}
      </div>
      <label>Name<input value={name} onChange={(e) => setName(e.target.value)} autoFocus={!existing} /></label>
      <div className="row">
        <label>Quantity<input type="number" min={0} step="any" inputMode="decimal" value={quantity} onChange={(e) => setQuantity(Number(e.target.value))} /></label>
        <label>Unit<input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="item, g, pack…" /></label>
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
