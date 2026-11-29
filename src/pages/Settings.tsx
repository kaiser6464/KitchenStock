import { useCallback, useEffect, useState } from 'react';
import LoadError from '../components/LoadError';
import Icon from '../components/Icon';
import { useSession } from '../auth/AuthGate';
import { formatUkLocal } from '../lib/dates';
import { deleteLocation, listLocations, reorderLocations, saveLocation } from '../lib/stock';
import { NFC_BASE, supabase } from '../lib/supabase';
import { canWriteNfc, writeSticker } from '../lib/nfc';
import { useAppUpdate } from '../components/UpdatePrompts';
import { downloadUpdate, installedAppVersion } from '../lib/releases';
import { WEB_VERSION } from '../lib/whatsNew';
import type { Location, LocationKind } from '../lib/types';

const KINDS: LocationKind[] = ['fridge', 'freezer', 'cupboard', 'other'];

export default function Settings() {
  const { email } = useSession();
  const [spaces, setSpaces] = useState<Location[]>([]);
  const [newName, setNewName] = useState('');
  const [newKind, setNewKind] = useState<LocationKind>('cupboard');
  const [copied, setCopied] = useState<string | null>(null);
  const [nfcOk] = useState(canWriteNfc);
  const appUpdate = useAppUpdate();
  const [nfcMsg, setNfcMsg] = useState<string | null>(null);
  async function write(s: Location) {
    setNfcMsg(`Hold your phone to the ${s.name} sticker…`);
    try {
      await writeSticker(NFC_BASE + s.slug);
      navigator.vibrate?.(80);
      setNfcMsg(`Sticker written for ${s.name}. Tap it to try it.`);
    } catch (e) {
      const err = e as Error;
      setNfcMsg(err.name === 'AbortError' ? 'Timed out — tap Write sticker and hold the phone to it again.' : err.name === 'NotAllowedError' ? 'NFC permission was declined. Allow NFC for this app in Chrome settings.' : `Couldn’t write: ${err.message}`);
    }
  }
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
      {appUpdate && (
        <button className="card update-card" onClick={() => downloadUpdate(appUpdate.download_url)}>
          <Icon name="download" />
          <span><strong>Kitchen Stock {appUpdate.version} is ready</strong><br /><span className="muted small">You’re on {installedAppVersion()}. Tap to download, then open the file and choose Update.</span></span>
        </button>
      )}
      <div className="card">
        <h2>Storage spaces</h2>
        <ul className="spaces">
          {spaces.map((s, i) => (
            <li key={s.id} className="space-row">
              <input aria-label={`Name of ${s.name}`} defaultValue={s.name}
                onBlur={(e) => { const v = e.target.value.trim(); if (v && v !== s.name) safely(() => saveLocation({ id: s.id, name: v }))(); }} />
              <span className="muted small">{s.last_stocktake_at ? `Checked ${formatUkLocal(s.last_stocktake_at)}` : 'Not checked yet'}</span>
              <div className="row">
                <button className="icon-btn" aria-label={`Move ${s.name} up`} onClick={() => move(i, -1)}><Icon name="arrow_upward" /></button>
                <button className="icon-btn" aria-label={`Move ${s.name} down`} onClick={() => move(i, 1)}><Icon name="arrow_downward" /></button>
                {nfcOk && <button className="primary" aria-label={`Write sticker for ${s.name}`} onClick={() => write(s)}>Write sticker</button>}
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
        {nfcMsg && <p className="notice" role="status">{nfcMsg}</p>}
        {nfcOk ? (
          <p className="muted small">Tap “Write sticker”, then hold the back of your phone to the sticker until it buzzes.</p>
        ) : (
          <p className="muted small">To write stickers from here, open the app in Chrome on Android. Or tap “NFC link” and use the NFC Tools app: Write → Add a record → URL → paste.</p>
        )}
      </div>
      <div className="card">
        <p className="muted small">Signed in as {email}</p>
        <p className="muted small">Version {WEB_VERSION}{installedAppVersion() ? ` · Android app ${installedAppVersion()}` : ''}</p>
        <button onClick={() => supabase.auth.signOut()}>Sign out</button>
      </div>
    </section>
  );
}
