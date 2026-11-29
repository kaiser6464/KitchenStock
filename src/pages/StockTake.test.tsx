import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi, beforeEach } from 'vitest';
import { item, loc } from '../test/fixtures';

const saveItem = vi.fn().mockResolvedValue({ id: 'n' });
const setQuantity = vi.fn().mockResolvedValue({});
const markStocktaken = vi.fn().mockResolvedValue(undefined);
const listItems = vi.fn();
vi.mock('../lib/stock', () => ({
  listLocations: vi.fn().mockResolvedValue([
    loc({ id: 'l7', name: 'Crisps Cupboard', slug: 'crisps-cupboard', kind: 'cupboard', sort_order: 7 }),
    loc({ id: 'l8', name: 'Tin Cupboard', slug: 'tin-cupboard', kind: 'cupboard', sort_order: 8 }),
  ]),
  listItems: (...a: unknown[]) => listItems(...a),
  saveItem: (...a: unknown[]) => saveItem(...a),
  setQuantity: (...a: unknown[]) => setQuantity(...a),
  markStocktaken: (...a: unknown[]) => markStocktaken(...a),
}));
vi.mock('../lib/photos', () => ({ resolvePhotoUrl: async () => null }));
import StockTake from './StockTake';

beforeEach(() => { vi.clearAllMocks(); });
const renderAt = (p: string) =>
  render(<MemoryRouter initialEntries={[p]}><Routes>
    <Route path="/stocktake" element={<StockTake />} />
    <Route path="/stocktake/:slug" element={<StockTake />} />
    <Route path="/" element={<p>home</p>} />
  </Routes></MemoryRouter>);

test('quick-add inserts into this space and clears', async () => {
  listItems.mockResolvedValue([]);
  renderAt('/stocktake/tin-cupboard');
  const name = await screen.findByLabelText(/quick add name/i);
  await userEvent.type(name, 'Pasta');
  const qty = screen.getByLabelText(/quick add quantity/i);
  await userEvent.clear(qty); await userEvent.type(qty, '2');
  await userEvent.click(screen.getByRole('button', { name: /^add$/i }));
  expect(saveItem).toHaveBeenCalledWith(expect.objectContaining({ name: 'Pasta', quantity: 2, location_id: 'l8', source: 'manual' }));
  expect(name).toHaveValue('');
});

test('changed quantities save on Finish and mark the space checked', async () => {
  listItems.mockResolvedValue([item({ id: 'beans', name: 'Beans', quantity: 3, location_id: 'l8' })]);
  renderAt('/stocktake/tin-cupboard');
  await userEvent.click(await screen.findByRole('button', { name: /less beans/i }));
  await userEvent.click(screen.getByRole('button', { name: /less beans/i }));
  await userEvent.click(screen.getByRole('button', { name: /finish/i }));
  expect(setQuantity).toHaveBeenCalledWith(expect.objectContaining({ id: 'beans' }), 1);
  expect(markStocktaken).toHaveBeenCalledWith('l8');
});

test('full stock take: Next space, then Finish on the last', async () => {
  listItems.mockResolvedValue([]);
  renderAt('/stocktake');
  expect(await screen.findByRole('heading', { name: /crisps cupboard/i })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /next space/i }));
  expect(await screen.findByRole('heading', { name: /tin cupboard/i })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /finish/i })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /next space/i })).not.toBeInTheDocument();
});
