import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi, beforeEach } from 'vitest';
import { item, loc } from './fixtures';

const m = vi.hoisted(() => ({ listLocations: vi.fn(), listItems: vi.fn(), saveItem: vi.fn(), setQuantity: vi.fn(), markStocktaken: vi.fn() }));
vi.mock('../lib/stock', () => m);
const idf = vi.hoisted(() => ({ identifyShelf: vi.fn() }));
vi.mock('../lib/identify', () => idf);
vi.mock('../lib/productImage', () => ({ findProductImage: async () => null }));
vi.mock('../lib/photos', () => ({ resolvePhotoUrl: async (u: string | null) => u }));
import ShelfScan from '../pages/ShelfScan';

const cumin = item({ id: 'a1', name: 'Ground Cumin', quantity: 1, unit: 'jar', location_id: 's', expiry_date: '2027-01-31', expiry_kind: 'best_before' });
const toms = item({ id: 'b2', name: 'Chopped Tomatoes', quantity: 2, unit: 'tin', location_id: 's' });
const chilli = item({ id: 'c3', name: 'Chilli Flakes', quantity: 1, unit: 'jar', location_id: 's' });

beforeEach(() => {
  vi.clearAllMocks();
  m.listLocations.mockResolvedValue([loc({ id: 's', name: 'Spice Cupboard', slug: 'spice-cupboard', kind: 'cupboard' })]);
  m.listItems.mockResolvedValue([cumin, toms, chilli]);
  m.saveItem.mockResolvedValue({ id: 'n' });
  m.setQuantity.mockResolvedValue({});
  m.markStocktaken.mockResolvedValue(undefined);
  idf.identifyShelf.mockResolvedValue({ ok: true,
    seen: [
      { id: 'b2', count: 3, expiry_date: null, expiry_kind: 'none' },
      { id: 'a1', count: null, expiry_date: '2027-03-31', expiry_kind: 'best_before' },
    ],
    new: [{ name: 'Smoked Paprika', quantity: 1, unit: 'jar', expiry_date: '2027-06-01', expiry_kind: 'best_before', category: 'sauces_spices' }],
  });
});

const r = () => render(<MemoryRouter initialEntries={['/stocktake/spice-cupboard/scan']}><Routes>
  <Route path="/stocktake/:slug/scan" element={<ShelfScan />} /><Route path="/c/:slug" element={<p>space page</p>} /></Routes></MemoryRouter>);
const addPhotos = async (c: HTMLElement, n = 2) => {
  await screen.findByRole('heading', { name: /scan this cupboard/i });
  const input = c.querySelector('input[type=file]') as HTMLInputElement;
  for (let i = 0; i < n; i++) await userEvent.upload(input, new File(['x'], `p${i}.jpg`, { type: 'image/jpeg' }));
};

test('photos are compared with the list: still there, new, and not spotted — with dates', async () => {
  globalThis.URL.createObjectURL = vi.fn(() => 'blob:x'); globalThis.URL.revokeObjectURL = vi.fn();
  const { container } = r();
  await addPhotos(container);
  expect(await screen.findByText('2 photos')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /check these photos/i }));
  expect(idf.identifyShelf).toHaveBeenCalledWith(expect.any(Array), [
    { id: 'a1', name: 'Ground Cumin', quantity: 1, unit: 'jar' },
    { id: 'b2', name: 'Chopped Tomatoes', quantity: 2, unit: 'tin' },
    { id: 'c3', name: 'Chilli Flakes', quantity: 1, unit: 'jar' },
  ]);
  const still = await screen.findByRole('region', { name: /still there/i });
  const tomRow = within(still).getByRole('group', { name: 'Chopped Tomatoes' });
  expect(within(tomRow).getByLabelText(/update amount to 3/i)).toBeChecked();
  const cuminRow = within(still).getByRole('group', { name: 'Ground Cumin' });
  expect(within(cuminRow).getByLabelText(/update date to wed 31 mar/i)).toBeChecked();
  const fresh = screen.getByRole('region', { name: /new/i });
  expect(within(fresh).getByRole('group', { name: 'Smoked Paprika' })).toBeInTheDocument();
  const missing = screen.getByRole('region', { name: /not spotted/i });
  const chilliRow = within(missing).getByRole('group', { name: 'Chilli Flakes' });
  expect(within(chilliRow).getByLabelText(/gone/i)).not.toBeChecked();
  await userEvent.click(within(chilliRow).getByLabelText(/gone/i));
  await userEvent.click(screen.getByRole('button', { name: /apply changes/i }));
  await waitFor(() => expect(m.markStocktaken).toHaveBeenCalledWith('s'));
  expect(m.setQuantity).toHaveBeenCalledWith(toms, 3);
  expect(m.setQuantity).toHaveBeenCalledWith(chilli, 0);
  expect(m.saveItem).toHaveBeenCalledWith(expect.objectContaining({ id: 'a1', expiry_date: '2027-03-31', expiry_kind: 'best_before' }));
  expect(m.saveItem).toHaveBeenCalledWith(expect.objectContaining({ name: 'Smoked Paprika', location_id: 's', expiry_date: '2027-06-01', category: 'sauces_spices', source: 'manual' }));
  expect(await screen.findByText('space page')).toBeInTheDocument();
});

test('unticking a suggestion leaves that item alone', async () => {
  globalThis.URL.createObjectURL = vi.fn(() => 'blob:x'); globalThis.URL.revokeObjectURL = vi.fn();
  const { container } = r();
  await addPhotos(container, 1);
  await userEvent.click(await screen.findByRole('button', { name: /check these photos/i }));
  const still = await screen.findByRole('region', { name: /still there/i });
  await userEvent.click(within(within(still).getByRole('group', { name: 'Chopped Tomatoes' })).getByLabelText(/update amount/i));
  await userEvent.click(screen.getByRole('button', { name: /apply changes/i }));
  await waitFor(() => expect(m.markStocktaken).toHaveBeenCalled());
  expect(m.setQuantity).not.toHaveBeenCalledWith(toms, 3);
});

test('at most 6 photos, and a failed check keeps them for Try again', async () => {
  globalThis.URL.createObjectURL = vi.fn(() => 'blob:x'); globalThis.URL.revokeObjectURL = vi.fn();
  idf.identifyShelf.mockResolvedValueOnce({ ok: false, reason: 'offline' });
  const { container } = r();
  await addPhotos(container, 7);
  expect(await screen.findByText('6 photos')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /check these photos/i }));
  expect(await screen.findByText(/no signal/i)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /try again/i }));
  expect(idf.identifyShelf).toHaveBeenCalledTimes(2);
  expect(idf.identifyShelf.mock.calls[1][0]).toHaveLength(6);
});
