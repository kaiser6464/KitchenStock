import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi, beforeEach } from 'vitest';
import { item, loc } from './fixtures';

const m = vi.hoisted(() => ({
  listLocations: vi.fn(), listItems: vi.fn(), currentMealPlan: vi.fn(), saveItem: vi.fn(),
  setQuantity: vi.fn(), markStocktaken: vi.fn(), getItem: vi.fn(), moveItem: vi.fn(),
  useAmount: vi.fn(), markFinished: vi.fn(), markBinned: vi.fn(),
}));
vi.mock('../lib/stock', () => m);
const mealsMock = vi.hoisted(() => ({ getPlan: vi.fn().mockResolvedValue(null), setMeal: vi.fn(), listFavourites: vi.fn().mockResolvedValue([]), addFavourite: vi.fn(), removeFavourite: vi.fn() }));
vi.mock('../lib/meals', async (orig) => ({ ...(await orig<typeof import('../lib/meals')>()), ...mealsMock }));
const upload = vi.hoisted(() => vi.fn());
vi.mock('../lib/photos', () => ({ resolvePhotoUrl: async () => null, uploadItemPhoto: upload }));

import Home from '../pages/Home';
import Plan from '../pages/Plan';
import StockTake from '../pages/StockTake';
import ItemForm from '../pages/ItemForm';

beforeEach(() => {
  vi.clearAllMocks();
  m.listLocations.mockResolvedValue([loc({ id: 'l7', name: 'Crisps Cupboard', slug: 'crisps-cupboard' }), loc({ id: 'l8', name: 'Tin Cupboard', slug: 'tin-cupboard' })]);
  m.listItems.mockResolvedValue([]);
  m.currentMealPlan.mockResolvedValue(null);
  m.saveItem.mockResolvedValue({ id: 'new1', name: 'x' });
  m.setQuantity.mockResolvedValue({});
  m.markStocktaken.mockResolvedValue(undefined);
});

test('C1: Home without a today prop fetches once, not in a loop', async () => {
  render(<MemoryRouter><Home /></MemoryRouter>);
  await screen.findByText(/no plan yet/i);
  await act(() => new Promise((r) => setTimeout(r, 100)));
  expect(m.currentMealPlan).toHaveBeenCalledTimes(1);
});

test('C1: Plan without a today prop fetches once', async () => {
  render(<MemoryRouter><Plan /></MemoryRouter>);
  await screen.findByRole('button', { name: /add dinner for phil/i });
  await act(() => new Promise((r) => setTimeout(r, 100)));
  expect(mealsMock.getPlan).toHaveBeenCalledTimes(1);
});

test('I7: a failed load shows a retry message instead of Loading forever', async () => {
  m.currentMealPlan.mockRejectedValue(new Error('406'));
  render(<MemoryRouter><Home /></MemoryRouter>);
  expect(await screen.findByText(/couldn't load/i)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
});

const st = (p: string) => render(<MemoryRouter initialEntries={[p]}><Routes>
  <Route path="/stocktake" element={<StockTake />} /><Route path="/stocktake/:slug" element={<StockTake />} />
  <Route path="/c/:slug" element={<p>space</p>} /><Route path="/" element={<p>home</p>} /></Routes></MemoryRouter>);

test('I2: quick-add keeps counts already adjusted', async () => {
  m.listItems.mockResolvedValue([item({ id: 'beans', name: 'Beans', quantity: 3, location_id: 'l8' })]);
  st('/stocktake/tin-cupboard');
  await userEvent.click(await screen.findByRole('button', { name: /less beans/i }));
  await userEvent.click(screen.getByRole('button', { name: /less beans/i }));
  m.listItems.mockResolvedValue([item({ id: 'beans', name: 'Beans', quantity: 3, location_id: 'l8' }), item({ id: 'new1', name: 'Pasta', quantity: 1, location_id: 'l8' })]);
  await userEvent.type(screen.getByLabelText(/quick add name/i), 'Pasta');
  await userEvent.click(screen.getByRole('button', { name: /^add$/i }));
  await screen.findByText('Pasta');
  expect(screen.getByLabelText('Quantity of Beans')).toHaveValue(1);
  await userEvent.click(screen.getByRole('button', { name: /finish/i }));
  expect(m.setQuantity).toHaveBeenCalledWith(expect.objectContaining({ id: 'beans' }), 1);
});

test('I3: double-tapping Next space only checks the current space once', async () => {
  let release!: () => void;
  m.markStocktaken.mockImplementation(() => new Promise<void>((r) => { release = r; }));
  st('/stocktake');
  const next = await screen.findByRole('button', { name: /next space/i });
  await userEvent.dblClick(next); // second tap lands while the first save is in flight
  expect(m.markStocktaken).toHaveBeenCalledTimes(1);
  await act(async () => release());
  expect(await screen.findByRole('heading', { name: /tin cupboard/i })).toBeInTheDocument();
  expect(m.markStocktaken).toHaveBeenCalledTimes(1);
  expect(m.markStocktaken).toHaveBeenCalledWith('l7');
});

const form = () => render(<MemoryRouter initialEntries={['/item/new']}><Routes>
  <Route path="/item/new" element={<ItemForm />} /><Route path="*" element={<p>left</p>} /></Routes></MemoryRouter>);

test('I4: saving quantity 0 marks the item finished', async () => {
  form();
  await userEvent.type(await screen.findByLabelText(/^name/i), 'Milk');
  const q = screen.getByLabelText(/quantity/i);
  await userEvent.clear(q); await userEvent.type(q, '0');
  await userEvent.click(screen.getByRole('button', { name: /save/i }));
  expect(m.saveItem).toHaveBeenCalledWith(expect.objectContaining({ quantity: 0, status: 'finished' }));
});

test('I6: a failed photo upload then Save again updates, not duplicates', async () => {
  upload.mockRejectedValueOnce(new Error('upload failed')).mockResolvedValueOnce('storage:new1.jpg');
  const { container } = form();
  await userEvent.type(await screen.findByLabelText(/^name/i), 'Cake');
  const file = new File(['x'], 'a.jpg', { type: 'image/jpeg' });
  globalThis.URL.createObjectURL = vi.fn(() => 'blob:x');
  globalThis.URL.revokeObjectURL = vi.fn();
  await userEvent.upload(container.querySelector('input[type=file]') as HTMLInputElement, file);
  await userEvent.click(screen.getByRole('button', { name: /save/i }));
  expect(await screen.findByText('upload failed')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /save/i }));
  await waitFor(() => expect(m.saveItem.mock.calls.length).toBeGreaterThanOrEqual(2));
  expect(m.saveItem.mock.calls[1][0]).toMatchObject({ id: 'new1' });
});
