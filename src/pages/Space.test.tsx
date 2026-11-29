import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { loc, item } from '../test/fixtures';

const useOne = vi.fn().mockResolvedValue({});
const listItems = vi.fn();
vi.mock('../lib/stock', () => ({
  listLocations: vi.fn().mockResolvedValue([loc({}), loc({ id: 'l2', name: 'Bread Bin', slug: 'bread-bin' })]),
  listItems: (...a: unknown[]) => listItems(...a),
  useAmount: (...a: unknown[]) => useOne(...a),
  markFinished: vi.fn(), markBinned: vi.fn(),
}));
vi.mock('../lib/photos', () => ({ resolvePhotoUrl: async () => null }));

import Space from './Space';

const renderAt = (path: string) =>
  render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/c/:slug" element={<Space />} /></Routes></MemoryRouter>);

test('lists the space items in the order given and −1 uses one', async () => {
  listItems.mockResolvedValue([
    item({ id: 'a', name: 'Cream', expiry_date: '2026-12-06', expiry_kind: 'use_by' }),
    item({ id: 'b', name: 'Butter', expiry_date: '2027-03-27', expiry_kind: 'best_before' }),
  ]);
  renderAt('/c/fridge');
  expect(await screen.findByRole('heading', { name: 'Fridge' })).toBeInTheDocument();
  const names = (await screen.findAllByTestId('item-name')).map((n) => n.textContent);
  expect(names).toEqual(['Cream', 'Butter']);
  expect(listItems).toHaveBeenCalledWith({ locationId: 'l1' });
  await userEvent.click(screen.getAllByRole('button', { name: /use one/i })[0]);
  expect(useOne).toHaveBeenCalledWith(expect.objectContaining({ id: 'a' }), 1);
});

test('unknown sticker slug shows a friendly message', async () => {
  listItems.mockResolvedValue([]);
  renderAt('/c/does-not-exist');
  expect(await screen.findByText(/space not found/i)).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /home/i })).toHaveAttribute('href', '/');
});
