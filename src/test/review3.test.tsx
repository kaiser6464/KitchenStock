import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi, beforeEach } from 'vitest';
import { loc } from './fixtures';

const m = vi.hoisted(() => ({ listLocations: vi.fn(), createItem: vi.fn(), saveItem: vi.fn(), setItemPhoto: vi.fn() }));
vi.mock('../lib/stock', () => m);
const ph = vi.hoisted(() => ({ upload: vi.fn() }));
vi.mock('../lib/photos', () => ({ resolvePhotoUrl: async () => null, uploadItemPhoto: ph.upload }));
const idf = vi.hoisted(() => ({ identifyPhoto: vi.fn() }));
vi.mock('../lib/identify', () => idf);

import PhotoAdd from '../pages/PhotoAdd';
import Icon from '../components/Icon';
import BarcodeScanner from '../components/BarcodeScanner';

beforeEach(() => {
  vi.clearAllMocks();
  m.listLocations.mockResolvedValue([loc({ id: 'l8', name: 'Tin Cupboard', slug: 'tin-cupboard' })]);
  m.createItem.mockImplementation(async (i: { id: string }) => ({ ...i }));
});

const snap = (c: HTMLElement) => userEvent.upload(c.querySelector('input[type=file]') as HTMLInputElement, new File(['x'], 'a.jpg', { type: 'image/jpeg' }));

test('photo fallback with no signal keeps the photo and Retry saves exactly one item', async () => {
  idf.identifyPhoto.mockResolvedValue({ ok: false, reason: 'offline' });
  ph.upload.mockRejectedValueOnce(new Error('Failed to fetch')).mockResolvedValueOnce('storage:x.jpg');
  const { container } = render(<MemoryRouter initialEntries={['/add/photo?space=tin-cupboard']}><Routes><Route path="/add/photo" element={<PhotoAdd />} /></Routes></MemoryRouter>);
  await snap(container);
  expect(await screen.findByText(/no signal/i)).toBeInTheDocument();
  expect(m.createItem).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: /retry/i }));
  expect(await screen.findByText(/saved to “to identify”/i)).toBeInTheDocument();
  expect(m.createItem).toHaveBeenCalledTimes(1);
  const created = m.createItem.mock.calls[0][0];
  expect(created).toMatchObject({ name: 'Unidentified item', needs_identify: true, location_id: 'l8', image_url: 'storage:x.jpg' });
  expect(ph.upload.mock.calls[0][0]).toBe(created.id);
  expect(ph.upload.mock.calls[1][0]).toBe(created.id);
});

test('icons are small inline images, not a font', () => {
  const { container } = render(<Icon name="home" />);
  expect(container.querySelector('svg')).not.toBeNull();
  expect(container.querySelector('.material-symbols-rounded')).toBeNull();
});

describe('BarcodeScanner', () => {
  test('stops the camera if you leave before it finished starting', async () => {
    const stop = vi.fn();
    let resolve!: (s: MediaStream) => void;
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: () => new Promise((r) => { resolve = r; }) } });
    const { unmount } = render(<BarcodeScanner onDetected={() => {}} />);
    unmount();
    await act(async () => resolve({ getTracks: () => [{ stop }] } as unknown as MediaStream));
    expect(stop).toHaveBeenCalled();
  });

  test('says so if the barcode reader keeps failing', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => ({ getTracks: () => [{ stop() {} }] }) } });
    HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined);
    (window as any).BarcodeDetector = class { detect() { return Promise.reject(new Error('wasm failed')); } };
    render(<BarcodeScanner onDetected={() => {}} />);
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(await screen.findByText(/barcode reader isn’t working/i)).toBeInTheDocument();
    vi.useRealTimers();
    delete (window as any).BarcodeDetector;
  });
});
