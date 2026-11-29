import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { loc } from '../test/fixtures';

const saveLocation = vi.fn().mockResolvedValue({});
const deleteLocation = vi.fn().mockResolvedValue(undefined);
vi.mock('../lib/stock', () => ({
  listLocations: vi.fn().mockResolvedValue([loc({ id: 'l9', name: 'Bread Bin', slug: 'bread-bin', kind: 'other' })]),
  saveLocation: (...a: unknown[]) => saveLocation(...a),
  deleteLocation: (...a: unknown[]) => deleteLocation(...a),
  reorderLocations: vi.fn(),
}));
vi.mock('../lib/supabase', () => ({ supabase: { auth: { signOut: vi.fn() } }, NFC_BASE: 'https://kaiser6464.github.io/KitchenStock/#/c/' }));
import Settings from './Settings';

const writeText = vi.fn().mockResolvedValue(undefined);
Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });

test('add a space', async () => {
  render(<MemoryRouter><Settings /></MemoryRouter>);
  await userEvent.type(await screen.findByLabelText(/new space name/i), 'Cereal Cupboard');
  await userEvent.click(screen.getByRole('button', { name: /add space/i }));
  expect(saveLocation).toHaveBeenCalledWith(expect.objectContaining({ name: 'Cereal Cupboard', kind: 'cupboard' }));
});

test('copy NFC link', async () => {
  render(<MemoryRouter><Settings /></MemoryRouter>);
  await userEvent.click(await screen.findByRole('button', { name: /copy nfc link for bread bin/i }));
  expect(writeText).toHaveBeenCalledWith('https://kaiser6464.github.io/KitchenStock/#/c/bread-bin');
});

test('delete asks first', async () => {
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
  render(<MemoryRouter><Settings /></MemoryRouter>);
  await userEvent.click(await screen.findByRole('button', { name: /delete bread bin/i }));
  expect(confirm).toHaveBeenCalledWith(expect.stringMatching(/move to To put away/));
  expect(deleteLocation).not.toHaveBeenCalled();
});
