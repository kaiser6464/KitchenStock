import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

vi.mock('../lib/stock', () => ({
  currentMealPlan: vi.fn().mockResolvedValue({
    id: 'p', week_start: '2026-11-30', notes: null, created_at: '', updated_at: '',
    days: { '2026-11-30': { phil: { title: 'Steak & eggs', uses: ['Bacon'] }, bethany: { title: 'Paneer curry' } } },
    shopping_list: ['Eggs x12'],
  }),
}));
import Plan from './Plan';

test('renders days per person and the shopping list', async () => {
  render(<MemoryRouter><Plan today={new Date('2026-11-30T10:00:00')} /></MemoryRouter>);
  expect(await screen.findByText('Mon 30 Nov')).toBeInTheDocument();
  expect(screen.getByText('Steak & eggs')).toBeInTheDocument();
  expect(screen.getByText('Paneer curry')).toBeInTheDocument();
  expect(screen.getByText('Bacon')).toBeInTheDocument();
  expect(screen.getByText('Eggs x12')).toBeInTheDocument();
});
