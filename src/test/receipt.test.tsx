import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi, beforeEach } from 'vitest';
import { loc } from './fixtures';

const m = vi.hoisted(() => ({ listLocations: vi.fn(), saveItem: vi.fn() }));
vi.mock('../lib/stock', () => m);
const idf = vi.hoisted(() => ({ identifyReceipt: vi.fn() }));
vi.mock('../lib/identify', () => idf);
const img = vi.hoisted(() => ({ findProductImage: vi.fn() }));
vi.mock('../lib/productImage', () => img);
vi.mock('../lib/photos', () => ({ resolvePhotoUrl: async (u: string | null) => u }));
import ReceiptAdd from '../pages/ReceiptAdd';

beforeEach(() => {
  vi.clearAllMocks();
  m.listLocations.mockResolvedValue([loc({ id: 'f', name: 'Fridge', slug: 'fridge' }), loc({ id: 't', name: 'Tin Cupboard', slug: 'tin-cupboard' })]);
  m.saveItem.mockResolvedValue({ id: 'x' });
  img.findProductImage.mockResolvedValue(null);
});

const r = () => render(<MemoryRouter initialEntries={['/add/receipt']}><Routes>
  <Route path="/add/receipt" element={<ReceiptAdd today={new Date('2026-11-29T10:00:00')} />} /><Route path="/" element={<p>home page</p>} /></Routes></MemoryRouter>);
const upload = (c: HTMLElement) => userEvent.upload(c.querySelector('input[type=file]') as HTMLInputElement, new File(['x'], 'r.jpg', { type: 'image/jpeg' }));

test('receipt lines become a list with a space and expiry per line; only ticked lines are added', async () => {
  idf.identifyReceipt.mockResolvedValue({ ok: true, items: [
    { name: 'Semi Skimmed Milk', quantity: 2, unit: 'item', expiry_date: null, expiry_kind: 'none', is_food: true, space: 'Fridge' },
    { name: 'Baked Beans', quantity: 4, unit: 'tin', expiry_date: null, expiry_kind: 'none', is_food: true, space: null },
    { name: 'Bag for life', quantity: 1, unit: 'item', expiry_date: null, expiry_kind: 'none', is_food: false, space: null },
  ] });
  const { container } = r();
  await upload(container);
  const milk = await screen.findByRole('group', { name: 'Semi Skimmed Milk' });
  const beans = screen.getByRole('group', { name: 'Baked Beans' });
  const bag = screen.getByRole('group', { name: 'Bag for life' });
  expect(within(milk).getByLabelText(/space/i)).toHaveValue('f');
  expect(within(bag).getByRole('checkbox')).not.toBeChecked();
  await userEvent.selectOptions(within(beans).getByLabelText(/space/i), 't');
  await userEvent.click(within(milk).getByRole('button', { name: '+1w' }));
  expect(within(milk).getByLabelText(/expiry/i)).toHaveValue('2026-12-06');
  await userEvent.click(screen.getByRole('button', { name: /add 2 items/i }));
  await waitFor(() => expect(m.saveItem).toHaveBeenCalledTimes(2));
  expect(m.saveItem).toHaveBeenCalledWith(expect.objectContaining({ name: 'Semi Skimmed Milk', quantity: 2, location_id: 'f', expiry_date: '2026-12-06', expiry_kind: 'use_by', source: 'manual' }));
  expect(m.saveItem).toHaveBeenCalledWith(expect.objectContaining({ name: 'Baked Beans', unit: 'tin', location_id: 't', expiry_date: null, expiry_kind: 'none' }));
  expect(await screen.findByText('home page')).toBeInTheDocument();
});

test('printed dates (Ocado) come pre-filled', async () => {
  idf.identifyReceipt.mockResolvedValue({ ok: true, items: [
    { name: 'Double Cream', quantity: 600, unit: 'ml', expiry_date: '2026-12-06', expiry_kind: 'use_by', is_food: true, space: 'Fridge' },
  ] });
  const { container } = r();
  await upload(container);
  const cream = await screen.findByRole('group', { name: 'Double Cream' });
  expect(within(cream).getByLabelText(/expiry/i)).toHaveValue('2026-12-06');
});

test('an unreadable receipt can be retried with the same file', async () => {
  idf.identifyReceipt.mockResolvedValueOnce({ ok: false, reason: 'unreadable' }).mockResolvedValueOnce({ ok: true, items: [
    { name: 'Bread', quantity: 1, unit: 'item', expiry_date: null, expiry_kind: 'none', is_food: true, space: null },
  ] });
  const { container } = r();
  await upload(container);
  expect(await screen.findByText(/couldn’t read that receipt/i)).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /try again/i }));
  expect(await screen.findByRole('group', { name: 'Bread' })).toBeInTheDocument();
  expect(idf.identifyReceipt.mock.calls[1][0]).toBe(idf.identifyReceipt.mock.calls[0][0]);
});

test('product photos are found for each line, can be removed, and the food type is kept as a fallback', async () => {
  idf.identifyReceipt.mockResolvedValue({ ok: true, items: [
    { name: 'Yorkshire Puddings', quantity: 2, unit: 'pack', expiry_date: null, expiry_kind: 'none', is_food: true, space: 'Fridge', category: 'bakery' },
    { name: 'Broccoli', quantity: 1, unit: 'item', expiry_date: null, expiry_kind: 'none', is_food: true, space: 'Fridge', category: 'veg' },
  ] });
  img.findProductImage.mockImplementation(async (q: string) => (q === 'Yorkshire Puddings' ? 'https://off/yp.jpg' : 'https://off/brocc.jpg'));
  const { container } = r();
  await upload(container);
  const yp = await screen.findByRole('group', { name: 'Yorkshire Puddings' });
  await waitFor(() => expect(within(yp).getByRole('img')).toHaveAttribute('src', 'https://off/yp.jpg'));
  const br = screen.getByRole('group', { name: 'Broccoli' });
  await waitFor(() => expect(within(br).getByRole('img')).toBeInTheDocument());
  await userEvent.click(within(br).getByRole('button', { name: /remove photo/i }));
  await userEvent.click(screen.getByRole('button', { name: /add 2 items/i }));
  await waitFor(() => expect(m.saveItem).toHaveBeenCalledTimes(2));
  expect(m.saveItem).toHaveBeenCalledWith(expect.objectContaining({ name: 'Yorkshire Puddings', image_url: 'https://off/yp.jpg', category: 'bakery' }));
  expect(m.saveItem).toHaveBeenCalledWith(expect.objectContaining({ name: 'Broccoli', image_url: null, category: 'veg' }));
});
