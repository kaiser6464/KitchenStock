import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Icon from '../components/Icon';
import { identifyPhoto } from '../lib/identify';
import { uploadItemPhoto } from '../lib/photos';
import { createItem, listLocations } from '../lib/stock';
import type { Location } from '../lib/types';

type Phase = 'ready' | 'looking' | 'saving' | 'queued' | 'unsaved';

const REASONS: Record<string, string> = {
  quota: 'The free photo allowance is used up for today.',
  offline: 'There was no signal to check the photo.',
  service: 'The photo service didn’t answer.',
  not_configured: 'Photo recognition isn’t set up yet.',
};

export default function PhotoAdd() {
  const nav = useNavigate();
  const { search } = useLocation();
  const [phase, setPhase] = useState<Phase>('ready');
  const [why, setWhy] = useState('');
  const [spaces, setSpaces] = useState<Location[]>([]);
  // The photo and the id it will be saved under, kept so Retry never loses or duplicates it.
  const [pending, setPending] = useState<{ file: File; id: string } | null>(null);
  useEffect(() => { listLocations().then(setSpaces).catch(() => {}); }, []);
  const slug = new URLSearchParams(search).get('space');

  async function saveForLater(file: File, id: string) {
    setPhase('saving');
    try {
      const path = await uploadItemPhoto(id, file);
      const ls = spaces.length ? spaces : await listLocations();
      await createItem({
        id, name: 'Unidentified item', quantity: 1, unit: 'item', needs_identify: true, source: 'manual',
        image_url: path, location_id: ls.find((l) => l.slug === slug)?.id ?? null,
      });
      setPending(null);
      setPhase('queued');
    } catch {
      setPhase('unsaved');
    }
  }

  async function onPhoto(file: File) {
    setPhase('looking');
    const r = await identifyPhoto(file);
    if (r.ok) {
      nav(`/item/new${search}`, { replace: true, state: { prefill: { ...r.item }, photo: file } });
      return;
    }
    setWhy(REASONS[r.reason] ?? 'Couldn’t tell what that is.');
    const p = { file, id: crypto.randomUUID() };
    setPending(p);
    await saveForLater(p.file, p.id);
  }

  return (
    <section className="stack">
      <h1>Take a photo</h1>
      {(phase === 'looking' || phase === 'saving') && (
        <div className="card centre"><div className="spinner" /><p>{phase === 'looking' ? 'Looking at your photo…' : 'Saving…'}</p></div>
      )}
      {phase === 'queued' && (
        <div className="card"><p><strong>Saved to “To identify”.</strong> {why} Claude will fill it in next time you chat, or you can name it from the home screen.</p></div>
      )}
      {phase === 'unsaved' && pending && (
        <div className="card stack">
          <p><strong>No signal — your photo is kept but not saved yet.</strong> Try again when you’re back online.</p>
          <button className="primary" onClick={() => saveForLater(pending.file, pending.id)}>Retry</button>
        </div>
      )}
      {(phase === 'ready' || phase === 'queued') && (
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
