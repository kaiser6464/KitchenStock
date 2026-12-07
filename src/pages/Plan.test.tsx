import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi, beforeEach } from 'vitest';

const mm = vi.hoisted(() => ({ getPlan: vi.fn(), setMeal: vi.fn(), listFavourites: vi.fn(), addFavourite: vi.fn(), removeFavourite: vi.fn() }));
vi.mock('../lib/meals', async (orig) => ({ ...(await orig<typeof import('../lib/meals')>()), ...mm }));
import Plan from './Plan';

const plan = {
  id: 'p', week_start: '2026-11-30', notes: null, created_at: '', updated_at: '', shopping_list: [],
  days: {
    '2026-11-30': {
      note: 'Tonight, move to the fridge: 1 chicken breast',
      phil: { breakfast: { title: '3 scrambled eggs + 2 bacon', kcal: 430 }, lunch: { title: 'Beef burger + fried egg', kcal: 370 }, dinner: { title: 'Pork shoulder steak', kcal: 400 }, snacks: { title: 'Pork scratchings', kcal: 250 } },
      bethany: { dinner: { title: 'Creamy spinach & tomato gnocchi', notes: '15 min\n\nYou need:\n• gnocchi' } },
    },
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  mm.getPlan.mockImplementation(async (w: string) => (w === '2026-11-30' ? plan : null));
  mm.setMeal.mockResolvedValue(plan);
  mm.listFavourites.mockResolvedValue([{ id: 'f1', title: 'Shakshuka', notes: '30 min', kcal: null, slot: 'dinner', who: 'bethany' }]);
  mm.addFavourite.mockResolvedValue({ id: 'f2' });
});
const r = () => render(<MemoryRouter><Plan today={new Date('2026-11-30T09:00:00')} /></MemoryRouter>);

test('shows today with both plans, calories and the fridge note; Bethany’s blanks offer Add', async () => {
  r();
  expect(await screen.findByText('3 scrambled eggs + 2 bacon')).toBeInTheDocument();
  expect(screen.getByText(/1,450 kcal/)).toBeInTheDocument();
  expect(screen.getByText(/move to the fridge/i)).toBeInTheDocument();
  const beth = screen.getByRole('region', { name: 'Bethany' });
  expect(within(beth).getByText('Creamy spinach & tomato gnocchi')).toBeInTheDocument();
  expect(within(beth).getByRole('button', { name: /add breakfast for bethany/i })).toBeInTheDocument();
});

test('Bethany can add her own breakfast', async () => {
  r();
  await userEvent.click(await screen.findByRole('button', { name: /add breakfast for bethany/i }));
  const sheet = screen.getByRole('dialog', { name: /breakfast · bethany/i });
  await userEvent.type(within(sheet).getByLabelText(/^meal/i), 'Porridge with berries');
  await userEvent.click(within(sheet).getByRole('button', { name: /save/i }));
  expect(mm.setMeal).toHaveBeenCalledWith('2026-11-30', '2026-11-30', 'bethany', 'breakfast', { title: 'Porridge with berries' });
});

test('tapping a meal opens the cooking view; closing it goes back to the plan', async () => {
  r();
  await userEvent.click(await screen.findByRole('button', { name: /pork scratchings/i }));
  const cook = screen.getByRole('dialog', { name: 'Pork scratchings' });
  expect(within(cook).getByText(/snacks · phil/i)).toBeInTheDocument();
  await userEvent.click(within(cook).getByRole('button', { name: /close/i }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});

test('editing an existing meal, clearing it, and starring it as a favourite', async () => {
  r();
  await userEvent.click(await screen.findByRole('button', { name: /creamy spinach & tomato gnocchi/i }));
  const cook = screen.getByRole('dialog', { name: 'Creamy spinach & tomato gnocchi' });
  expect(within(cook).getByRole('checkbox', { name: 'gnocchi' })).toBeInTheDocument();
  await userEvent.click(within(cook).getByRole('button', { name: /edit meal/i }));
  expect(screen.queryByRole('dialog', { name: 'Creamy spinach & tomato gnocchi' })).not.toBeInTheDocument();
  const sheet = screen.getByRole('dialog', { name: /dinner · bethany/i });
  expect(within(sheet).getByLabelText(/notes/i)).toHaveValue('15 min\n\nYou need:\n• gnocchi');
  await userEvent.click(within(sheet).getByRole('button', { name: /add to favourites/i }));
  expect(mm.addFavourite).toHaveBeenCalledWith({ title: 'Creamy spinach & tomato gnocchi', notes: '15 min\n\nYou need:\n• gnocchi' }, 'dinner', 'bethany');
  await userEvent.click(within(sheet).getByRole('button', { name: /clear/i }));
  expect(mm.setMeal).toHaveBeenCalledWith('2026-11-30', '2026-11-30', 'bethany', 'dinner', null);
});

test('an empty slot can be filled from favourites', async () => {
  r();
  await userEvent.click(await screen.findByRole('button', { name: /add lunch for bethany/i }));
  const sheet = screen.getByRole('dialog', { name: /lunch · bethany/i });
  await userEvent.click(within(sheet).getByRole('button', { name: /pick from favourites/i }));
  await userEvent.click(within(sheet).getByRole('button', { name: /shakshuka/i }));
  expect(within(sheet).getByLabelText(/^meal/i)).toHaveValue('Shakshuka');
  await userEvent.click(within(sheet).getByRole('button', { name: /save/i }));
  expect(mm.setMeal).toHaveBeenCalledWith('2026-11-30', '2026-11-30', 'bethany', 'lunch', { title: 'Shakshuka', notes: '30 min' });
});

test('next week can be planned too', async () => {
  r();
  await screen.findByText('3 scrambled eggs + 2 bacon');
  await userEvent.click(screen.getByRole('button', { name: /next week/i }));
  await waitFor(() => expect(mm.getPlan).toHaveBeenCalledWith('2026-12-07'));
  expect(await screen.findByRole('button', { name: /add dinner for phil/i })).toBeInTheDocument();
});
