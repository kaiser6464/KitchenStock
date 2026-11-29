import { render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi, beforeEach } from 'vitest';

const rel = vi.hoisted(() => ({ fetchLatestRelease: vi.fn() }));
vi.mock('../lib/releases', async (orig) => ({ ...(await orig<typeof import('../lib/releases')>()), fetchLatestRelease: rel.fetchLatestRelease }));
const sw = vi.hoisted(() => ({ needRefresh: false, update: vi.fn() }));
vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [sw.needRefresh, vi.fn()], offlineReady: [false, vi.fn()], updateServiceWorker: sw.update }),
}));
vi.mock('../lib/whatsNew', () => ({ WEB_VERSION: '1.1.0', WHATS_NEW: { '1.1.0': [{ icon: 'receipt_long', title: 'Receipt photos', text: 'Product pictures for receipt items.' }] } }));

import UpdatePrompts from './UpdatePrompts';

beforeEach(() => {
  localStorage.clear(); vi.clearAllMocks(); sw.needRefresh = false;
  localStorage.setItem('ks-whats-new-seen', '1.1.0');
  rel.fetchLatestRelease.mockResolvedValue({ version: '1.1.0', download_url: 'https://github.com/x.apk', notes: null });
});
const r = () => render(<MemoryRouter><UpdatePrompts /></MemoryRouter>);

test('inside an older Android app: "ready" sheet with download, and Not now hides it for that version', async () => {
  localStorage.setItem('ks-app-version', '1.0.0');
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  const { unmount } = r();
  expect(await screen.findByText('Kitchen Stock 1.1.0 is ready')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /download/i }));
  expect(open).toHaveBeenCalledWith('https://github.com/x.apk', '_blank');
  await userEvent.click(screen.getByRole('button', { name: /not now/i }));
  expect(screen.queryByText('Kitchen Stock 1.1.0 is ready')).not.toBeInTheDocument();
  unmount();
  r();
  await act(() => new Promise((res) => setTimeout(res, 20)));
  expect(screen.queryByText('Kitchen Stock 1.1.0 is ready')).not.toBeInTheDocument();
});

test('up to date, or in the browser rather than the app: no APK prompt', async () => {
  localStorage.setItem('ks-app-version', '1.1.0');
  const { unmount } = r();
  await act(() => new Promise((res) => setTimeout(res, 20)));
  expect(screen.queryByText(/is ready/)).not.toBeInTheDocument();
  unmount();
  localStorage.removeItem('ks-app-version');
  r();
  await act(() => new Promise((res) => setTimeout(res, 20)));
  expect(rel.fetchLatestRelease).toHaveBeenCalledTimes(1);
});

test('a web update shows a Reload bar', async () => {
  sw.needRefresh = true;
  r();
  await userEvent.click(screen.getByRole('button', { name: /reload/i }));
  expect(sw.update).toHaveBeenCalledWith(true);
});

test("What's new shows once per version", async () => {
  localStorage.removeItem('ks-whats-new-seen');
  const { unmount } = r();
  expect(await screen.findByText("What's new in 1.1.0")).toBeInTheDocument();
  expect(screen.getByText('Receipt photos')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /lovely/i }));
  unmount();
  r();
  await act(() => new Promise((res) => setTimeout(res, 20)));
  expect(screen.queryByText("What's new in 1.1.0")).not.toBeInTheDocument();
});
