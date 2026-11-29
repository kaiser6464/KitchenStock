import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import { identifyPhoto } from '../lib/identify';
import { uploadItemPhoto } from '../lib/photos';
import { listLocations, saveItem, setItemPhoto } from '../lib/stock';
import type { Location } from '../lib/types';

type Phase = 'ready' | 'looking' | 'queued' | 'error';

export default function PhotoAdd() {
  const nav = useNavigate();
  const { search } = useLocation();
  const [phase, setPhase] = useState<Phase>('ready');
  const [msg, setMsg] = useState('');
  const [spaces, setSpaces] = useState<Location[]>([]);
  useEffect(() => { listLocations().then(setSpaces).catch(() => {}); }, []);
  const slug = new URLSearchParams(search).get('space');

  async function onPhoto(file: File) {
    setPhase('looking');
    const r = await identifyPhoto(file);
    if (r.ok) {
      nav(`/item/new${search}`, { replace: true, state: { prefill: { ...r.item }, photo: file } });
      return;
    }
    // Fallback: keep the photo so it can be named later.
    try {
      const ls = spaces.length ? spaces : await listLocations();
      const saved = await saveItem({
        name: 'Unidentified item', quantity: 1, unit: 'item', needs_identify: true, source: 'manual',
        location_id: ls.find((l) => l.slug === slug)?.id ?? null,
      });
      await setItemPhoto(saved.id, await uploadItemPhoto(saved.id, file));
      setMsg(r.reason === 'quota' ? 'The free photo allowance is used up for today.' : r.reason === 'offline' ? 'Couldn’t reach the photo service.' : 'Couldn’t tell what that is.');
      setPhase('queued');
    } catch (e) {
      setMsg((e as Error).message); setPhase('error');
    }
  }

  return (
    <section className="stack">
      <h1>Take a photo</h1>
      {phase === 'looking' && <div className="card centre"><div className="spinner" /><p>Looking at your photo…</p></div>}
      {phase === 'queued' && (
        <div className="card">
          <p><strong>Saved to “To identify”.</strong> {msg} Claude will fill it in next time you chat, or you can edit it from the home screen.</p>
        </div>
      )}
      {phase === 'error' && <p className="error">Couldn’t save — {msg}</p>}
      {phase !== 'looking' && (
        <label className="button primary big">
          <Icon name="photo_camera" /> {phase === 'ready' ? 'Open camera' : 'Take another'}
          <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) onPhoto(f); e.target.value = ''; }} />
        </label>
      )}
      <p className="muted small">Get the front of the pack and, if you can, the use-by date in the shot.</p>
      <Link className="button" to={phase === 'queued' ? '/' : `/item/new${search}`}>{phase === 'queued' ? 'Done' : 'Type it in instead'}</Link>
    </section>
  );
}
