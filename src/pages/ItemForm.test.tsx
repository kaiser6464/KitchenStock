import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { loc } from '../test/fixtures';

const saveItem = vi.fn().mockResolvedValue({ id: 'new' });
vi.mock('../lib/stock', () => ({
  listLocations: vi.fn().mockResolvedValue([loc({}), loc({ id: 'l8', name: 'Tin Cupboard', slug: 'tin-cupboard', kind: 'cupboard' })]),
  getItem: vi.fn().mockResolvedValue(null),
  saveItem: (...a: unknown[]) => saveItem(...a),
}));
vi.mock('../lib/photos', () => ({ resolvePhotoUrl: async () => null, uploadItemPhoto: vi.fn() }));

import ItemForm from './ItemForm';

const renderNew = (q = '') =>
  render(<MemoryRouter initialEntries={[`/item/new${q}`]}><Routes><Route path="/item/new" element={<ItemForm today={new Date('2026-11-29T10:00:00')} />} /><Route path="*" element={<p>left</p>} /></Routes></MemoryRouter>);

test('+1w sets expiry a week ahead', async () => {
  renderNew();
  await userEvent.click(await screen.findByRole('button', { name: '+1w' }));
  expect(screen.getByLabelText(/expiry date/i)).toHaveValue('2026-12-06');
});

test('name is required', async () => {
  renderNew();
  await userEvent.click(await screen.findByRole('button', { name: /save/i }));
  expect(screen.getByText('Name is required')).toBeInTheDocument();
  expect(saveItem).not.toHaveBeenCalled();
});

test('space preselected from ?space= and saved', async () => {
  renderNew('?space=tin-cupboard');
  await userEvent.type(await screen.findByLabelText(/^name/i), 'Baked beans');
  await screen.findByRole('option', { name: 'Tin Cupboard' });
  await userEvent.click(screen.getByRole('button', { name: /save/i }));
  expect(saveItem).toHaveBeenCalledWith(expect.objectContaining({ name: 'Baked beans', location_id: 'l8', quantity: 1 }));
});
