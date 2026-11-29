import { vi, beforeEach, afterEach } from 'vitest';
import { compareVersions, fetchLatestRelease, rememberAppVersion, installedAppVersion, dismissUpdate, isDismissed } from './releases';

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

test('compareVersions', () => {
  expect(compareVersions('1.10.0', '1.9.3')).toBe(1);
  expect(compareVersions('1.0.0', '1.0.0')).toBe(0);
  expect(compareVersions('1.0.0', '1.0.1')).toBe(-1);
});

test('the Android app tells the web app its version via ?app=, and it is remembered', () => {
  expect(installedAppVersion()).toBeNull();
  rememberAppVersion('?app=1.0.0');
  expect(installedAppVersion()).toBe('1.0.0');
  rememberAppVersion('');                       // later opens (e.g. from a sticker) have no ?app=
  expect(installedAppVersion()).toBe('1.0.0');
  rememberAppVersion('?app=nonsense');
  expect(installedAppVersion()).toBe('1.0.0');
});

test('latest release comes from GitHub Releases (tag android-vX.Y.Z with an .apk)', async () => {
  const f = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({
    tag_name: 'android-v1.1.0', body: 'Receipt photos', assets: [{ name: 'notes.txt', browser_download_url: 'https://x/notes.txt' }, { name: 'KitchenStock-1.1.0.apk', browser_download_url: 'https://github.com/kaiser6464/KitchenStock/releases/download/android-v1.1.0/KitchenStock-1.1.0.apk' }],
  })));
  expect(await fetchLatestRelease()).toEqual({ version: '1.1.0', download_url: 'https://github.com/kaiser6464/KitchenStock/releases/download/android-v1.1.0/KitchenStock-1.1.0.apk', notes: 'Receipt photos' });
  expect(String(f.mock.calls[0][0])).toBe('https://api.github.com/repos/kaiser6464/KitchenStock/releases/latest');
});

test('no release, no apk, or offline → null', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('{}', { status: 404 }));
  expect(await fetchLatestRelease()).toBeNull();
  vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({ tag_name: 'android-v1.1.0', assets: [] })));
  expect(await fetchLatestRelease()).toBeNull();
  vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('offline'));
  expect(await fetchLatestRelease()).toBeNull();
});

test('"Not now" only hides that version', () => {
  dismissUpdate('1.1.0');
  expect(isDismissed('1.1.0')).toBe(true);
  expect(isDismissed('1.2.0')).toBe(false);
});
