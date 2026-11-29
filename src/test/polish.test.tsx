import { render, screen, waitFor, act, renderHook } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi, beforeEach, afterEach } from 'vitest';
import { item, loc } from './fixtures';

const m = vi.hoisted(() => ({
  listLocations: vi.fn(), listItems: vi.fn(), saveItem: vi.fn(), getItem: vi.fn(), setItemPhoto: vi.fn(),
  setQuantity: vi.fn(), markStocktaken: vi.fn(),
}));
vi.mock('../lib/stock', () => m);
const upload = vi.hoisted(() => vi.fn());
vi.mock('../lib/photos', () => ({ resolvePhotoUrl: async () => null, uploadItemPhoto: upload }));

import ItemForm from '../pages/ItemForm';
import StockTake from '../pages/StockTake';
import { formatUkLocal, useToday, toIso } from '../lib/dates';

beforeEach(() => {
  vi.clearAllMocks();
  m.listLocations.mockResolvedValue([loc({}), loc({ id: 'l8', name: 'Tin Cupboard', slug: 'tin-cupboard' })]);
  m.listItems.mockResolvedValue([]);
  m.saveItem.mockResolvedValue({ id: 'new1', name: 'x' });
  m.getItem.mockResolvedValue(null);
  globalThis.URL.createObjectURL = vi.fn(() => 'blob:x');
  globalThis.URL.revokeObjectURL = vi.fn();
});

const form = (path = '/item/new') => render(<MemoryRouter initialEntries={[path]}><Routes>
  <Route path="/item/new" element={<ItemForm />} /><Route path="/item/:id" element={<ItemForm />} /><Route path="*" element={<p>left</p>} /></Routes></MemoryRouter>);

test('form: unit is a fixed list grouped into counted and measured', async () => {
  form();
  const unit = await screen.findByLabelText(/^unit/i);
  expect(unit.querySelectorAll('optgroup')).toHaveLength(2);
  await userEvent.type(screen.getByLabelText(/^name/i), 'Double cream');
  await userEvent.selectOptions(unit, 'ml');
  const q = screen.getByLabelText(/quantity/i);
  await userEvent.clear(q); await userEvent.type(q, '600');
  await userEvent.click(screen.getByRole('button', { name: /save/i }));
  expect(m.saveItem).toHaveBeenCalledWith(expect.objectContaining({ unit: 'ml', quantity: 600 }));
});

test('form: a cleared quantity is blank, not 0', async () => {
  form();
  await userEvent.type(await screen.findByLabelText(/^name/i), 'Milk');
  await userEvent.clear(screen.getByLabelText(/quantity/i));
  expect(screen.getByLabelText(/quantity/i)).toHaveValue(null);
  await userEvent.click(screen.getByRole('button', { name: /save/i }));
  expect(screen.getByText('Enter a quantity')).toBeInTheDocument();
  expect(m.saveItem).not.toHaveBeenCalled();
});

test('form: unknown item id says not found', async () => {
  form('/item/nope');
  expect(await screen.findByText(/item not found/i)).toBeInTheDocument();
});

test('form: photo is attached without an extra edit, and the preview URL is released', async () => {
  upload.mockResolvedValue('storage:new1.jpg');
  const { container, unmount } = form();
  await userEvent.type(await screen.findByLabelText(/^name/i), 'Cake');
  await userEvent.upload(container.querySelector('input[type=file]') as HTMLInputElement, new File(['x'], 'a.jpg', { type: 'image/jpeg' }));
  expect(URL.createObjectURL).toHaveBeenCalledTimes(1);
  await userEvent.click(screen.getByRole('button', { name: /save/i }));
  await waitFor(() => expect(m.setItemPhoto).toHaveBeenCalledWith('new1', 'storage:new1.jpg'));
  expect(m.saveItem).toHaveBeenCalledTimes(1);
  unmount();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:x');
});

const st = (p: string) => render(<MemoryRouter initialEntries={[p]}><Routes>
  <Route path="/stocktake/:slug" element={<StockTake />} /><Route path="*" element={<p>x</p>} /></Routes></MemoryRouter>);

test('stock take: measured items get an amount box with the unit, not ± by 1', async () => {
  m.listItems.mockResolvedValue([item({ id: 'c', name: 'Cream', quantity: 600, unit: 'ml', location_id: 'l8' })]);
  st('/stocktake/tin-cupboard');
  const box = await screen.findByLabelText('Quantity of Cream');
  expect(box).toHaveValue(600);
  expect(screen.getByText('ml', { selector: 'span' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /less cream/i })).not.toBeInTheDocument();
});

test('stock take: quick add with a unit', async () => {
  st('/stocktake/tin-cupboard');
  await userEvent.type(await screen.findByLabelText(/quick add name/i), 'Rice');
  const q = screen.getByLabelText(/quick add quantity/i);
  await userEvent.clear(q); await userEvent.type(q, '1');
  await userEvent.selectOptions(screen.getByLabelText(/quick add unit/i), 'kg');
  await userEvent.click(screen.getByRole('button', { name: /^add$/i }));
  expect(m.saveItem).toHaveBeenCalledWith(expect.objectContaining({ name: 'Rice', quantity: 1, unit: 'kg' }));
});

test('dates: "last checked" uses UK local date (00:30 BST counts as that day)', () => {
  expect(formatUkLocal('2026-07-01T23:30:00Z')).toBe('Thu 2 Jul');
  expect(formatUkLocal('2026-12-01T23:30:00Z')).toBe('Tue 1 Dec');
});

describe('useToday', () => {
  afterEach(() => vi.useRealTimers());
  test('moves on to the new day when the app comes back after midnight', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-29T23:50:00'));
    const { result } = renderHook(() => useToday());
    expect(toIso(result.current)).toBe('2026-11-29');
    vi.setSystemTime(new Date('2026-11-30T07:00:00'));
    act(() => { document.dispatchEvent(new Event('visibilitychange')); });
    expect(toIso(result.current)).toBe('2026-11-30');
  });
  test('a fixed date passed in stays fixed', () => {
    const d = new Date('2026-11-29T10:00:00');
    const { result } = renderHook(() => useToday(d));
    expect(result.current).toBe(d);
  });
});
