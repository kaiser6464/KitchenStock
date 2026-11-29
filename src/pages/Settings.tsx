import { useCallback, useEffect, useState } from 'react';
import LoadError from '../components/LoadError';
import { useSession } from '../auth/AuthGate';
import { formatUk } from '../lib/dates';
import { deleteLocation, listLocations, reorderLocations, saveLocation } from '../lib/stock';
import { NFC_BASE, supabase } from '../lib/supabase';
import type { Location, LocationKind } from '../lib/types';

const KINDS: LocationKind[] = ['fridge', 'freezer', 'cupboard', 'other'];

export default function Settings() {
  const { email } = useSession();
  const [spaces, setSpaces] = useState<Location[]>([]);
  const [newName, setNewName] = useState('');
  const [newKind, setNewKind] = useState<LocationKind>('cupboard');
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(async () => {
    try { setSpaces(await listLocations()); setError(null); } catch (e) { setError((e as Error).message); }
  }, []);
  const safely = (fn: () => Promise<unknown>) => async () => {
    try { await fn(); } catch (e) { window.alert(`That didn't save: ${(e as Error).message}`); }
    load();
  };
  useEffect(() => { load(); }, [load]);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    await safely(() => saveLocation({ name: newName.trim(), kind: newKind, sort_order: spaces.length + 1 }))();
    setNewName('');
  }
  async function move(idx: number, dir: -1 | 1) {
    const ids = spaces.map((s) => s.id);
    const j = idx + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[idx], ids[j]] = [ids[j], ids[idx]];
    await safely(() => reorderLocations(ids))();
  }
  async function remove(s: Location) {
    if (!window.confirm(`Delete ${s.name}? Items in here will move to To put away.`)) return;
    await safely(() => deleteLocation(s.id))();
  }
  async function copy(s: Location) {
    await navigator.clipboard.writeText(NFC_BASE + s.slug);
    setCopied(s.id); setTimeout(() => setCopied(null), 2000);
  }

  if (error) return <LoadError error={error} onRetry={load} />;
  return (
    <section className="stack">
      <h1>Settings</h1>
      <div className="card">
        <h2>Storage spaces</h2>
        <ul className="spaces">
          {spaces.map((s, i) => (
            <li key={s.id} className="space-row">
              <input aria-label={`Name of ${s.name}`} defaultValue={s.name}
                onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== s.name) safely(() => saveLocation({ id: s.id, name: v }))(); }} />
              <span className="muted small">{s.last_stocktake_at ? `Checked ${formatUk(s.last_stocktake_at.slice(0, 10))}` : 'Not checked yet'}</span>
              <div className="row">
                <button aria-label={`Move ${s.name} up`} onClick={() => move(i, -1)}>↑</button>
                <button aria-label={`Move ${s.name} down`} onClick={() => move(i, 1)}>↓</button>
                <button aria-label={`Copy NFC link for ${s.name}`} onClick={() => copy(s)}>{copied === s.id ? 'Copied!' : 'NFC link'}</button>
                <button aria-label={`Delete ${s.name}`} className="danger" onClick={() => remove(s)}>Delete</button>
              </div>
            </li>
          ))}
        </ul>
        <form onSubmit={add} className="row">
          <input aria-label="New space name" placeholder="New space, e.g. Cereal Cupboard" value={newName} onChange={(e) => setNewName(e.target.value)} />
          <select aria-label="New space type" value={newKind} onChange={(e) => setNewKind(e.target.value as LocationKind)}>
            {KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
          </select>
          <button type="submit" className="primary">Add space</button>
        </form>
        <p className="muted small">To set up a sticker: tap "NFC link", open NFC Tools → Write → Add a record → URL, paste, then hold your phone to the sticker.</p>
      </div>
      <div className="card">
        <p className="muted small">Signed in as {email}</p>
        <button onClick={() => supabase.auth.signOut()}>Sign out</button>
      </div>
    </section>
  );
}
