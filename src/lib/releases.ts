// "A new version of the Android app is ready" — copied from Nookable's approach, using GitHub Releases.
const APP_KEY = 'ks-app-version';
const DISMISSED_KEY = 'ks-update-dismissed';
const LATEST_URL = 'https://api.github.com/repos/kaiser6464/KitchenStock/releases/latest';
const VERSION_RE = /^\d+\.\d+\.\d+$/;

const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

/** -1 if a < b, 0 if equal, 1 if a > b ("1.10.0" > "1.9.3"). */
export function compareVersions(a: string, b: string) {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0) ? 1 : -1;
  return 0;
}

/** The Android app opens the site with ?app=<its version>. Remember it, so later opens (stickers) know too. */
export function rememberAppVersion(search: string) {
  const v = new URLSearchParams(search).get('app');
  if (v && VERSION_RE.test(v)) store.set(APP_KEY, v);
}

/** The installed Android app's version, or null when running in a normal browser. */
export const installedAppVersion = () => store.get(APP_KEY);

export interface Release { version: string; download_url: string; notes: string | null }

export async function fetchLatestRelease(): Promise<Release | null> {
  try {
    const res = await fetch(LATEST_URL, { headers: { Accept: 'application/vnd.github+json' } });
    if (!res.ok) return null;
    const j = await res.json();
    const version = String(j.tag_name ?? '').replace(/^android-v/, '');
    const apk = (j.assets ?? []).find((a: { name?: string }) => a.name?.endsWith('.apk'));
    if (!VERSION_RE.test(version) || !apk) return null;
    return { version, download_url: apk.browser_download_url, notes: j.body || null };
  } catch {
    return null;
  }
}

export const dismissUpdate = (version: string) => store.set(DISMISSED_KEY, version);
export const isDismissed = (version: string) => store.get(DISMISSED_KEY) === version;
export const downloadUpdate = (url: string) => { window.open(url, '_blank'); };
