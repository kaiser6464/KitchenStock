import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import { item, loc } from '../test/fixtures';

const listItems = vi.fn();
const currentMealPlan = vi.fn();
vi.mock('../lib/stock', () => ({
  listLocations: vi.fn().mockResolvedValue([loc({})]),
  listItems: (...a: unknown[]) => listItems(...a),
  currentMealPlan: (...a: unknown[]) => currentMealPlan(...a),
  moveItem: vi.fn(), useAmount: vi.fn(), markFinished: vi.fn(), markBinned: vi.fn(),
}));
vi.mock('../lib/photos', () => ({ resolvePhotoUrl: async () => null }));
import Home from './Home';

test('no plan says ask Claude; put-away count shows', async () => {
  currentMealPlan.mockResolvedValue(null);
  listItems.mockResolvedValue([
    item({ id: 'a', location_id: null }),
    item({ id: 'b', location_id: null }),
    item({ id: 'c', location_id: 'l1' }),
  ]);
  render(<MemoryRouter><Home today={new Date('2026-11-29T10:00:00')} /></MemoryRouter>);
  expect(await screen.findByText(/no plan yet — ask claude/i)).toBeInTheDocument();
  expect(await screen.findByText('To put away (2)')).toBeInTheDocument();
});
