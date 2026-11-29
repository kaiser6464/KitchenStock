import { useEffect, useState } from 'react';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { compareVersions, dismissUpdate, downloadUpdate, fetchLatestRelease, installedAppVersion, isDismissed, type Release } from '../lib/releases';
import { WEB_VERSION, WHATS_NEW } from '../lib/whatsNew';
import Icon from './Icon';

const SEEN_KEY = 'ks-whats-new-seen';
const seen = () => { try { return localStorage.getItem(SEEN_KEY); } catch { return null; } };
const markSeen = () => { try { localStorage.setItem(SEEN_KEY, WEB_VERSION); } catch { /* ignore */ } };

/** A newer Android app than the one installed (null in a normal browser or when up to date). */
export function useAppUpdate(): Release | null {
  const [release, setRelease] = useState<Release | null>(null);
  useEffect(() => {
    const installed = installedAppVersion();
    if (!installed) return;
    const check = () => fetchLatestRelease().then((r) => setRelease(r && compareVersions(r.version, installed) > 0 ? r : null));
    check();
    const onVis = () => { if (document.visibilityState === 'visible') check(); };
    document.addEventListener('visibilitychange', onVis);
    const timer = window.setInterval(check, 60 * 60 * 1000);
    return () => { document.removeEventListener('visibilitychange', onVis); window.clearInterval(timer); };
  }, []);
  return release;
}

/**
 * After updating: "What's new in 1.1.0" (once per version).
 * In the Android app: "Kitchen Stock 1.2.0 is ready" with a download, until "Not now" for that version.
 * Web-only changes: a "Reload" bar when a new version has downloaded in the background.
 */
export default function UpdatePrompts() {
  const app = useAppUpdate();
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW();
  const items = WHATS_NEW[WEB_VERSION] ?? [];
  const [showNew, setShowNew] = useState(() => seen() !== WEB_VERSION && items.length > 0);
  const [hidden, setHidden] = useState<string | null>(null);
  useEffect(() => { if (!items.length) markSeen(); }, [items.length]);

  const showApp = !showNew && app && hidden !== app.version && !isDismissed(app.version);

  return (
    <>
      {showNew && (
        <div className="scrim">
          <div className="sheet" role="dialog" aria-label="What's new">
            <div className="sheet-handle" />
            <h2>What's new in {WEB_VERSION}</h2>
            <ul className="whats-new">
              {items.map((it) => (
                <li key={it.title}><span className="wn-icon"><Icon name={it.icon} /></span><div><strong>{it.title}</strong><p className="muted small">{it.text}</p></div></li>
              ))}
            </ul>
            <button className="primary big" onClick={() => { markSeen(); setShowNew(false); }}>Lovely, thanks!</button>
          </div>
        </div>
      )}
      {showApp && (
        <div className="scrim">
          <div className="sheet" role="dialog" aria-label="Update ready">
            <div className="sheet-handle" />
            <h2>Kitchen Stock {app.version} is ready</h2>
            <p className="muted small">You’re on {installedAppVersion()}. Tap Download, then open the file and choose <strong>Update</strong>.</p>
            {app.notes && <p className="small">{app.notes}</p>}
            <div className="stack">
              <button className="primary big" onClick={() => downloadUpdate(app.download_url)}><Icon name="download" /> Download</button>
              <button className="big" onClick={() => { dismissUpdate(app.version); setHidden(app.version); }}>Not now</button>
            </div>
          </div>
        </div>
      )}
      {needRefresh && (
        <div className="snackbar" role="status">
          <span>A new version is ready</span>
          <button className="danger" onClick={() => updateServiceWorker(true)}>Reload</button>
        </div>
      )}
    </>
  );
}
