import { render, screen, act, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi, beforeEach } from 'vitest';

const sh = vi.hoisted(() => ({ listShopping: vi.fn(), addShopping: vi.fn(), setChecked: vi.fn(), clearChecked: vi.fn(), subscribeShopping: vi.fn(), live: null as null | (() => void) }));
vi.mock('../lib/shopping', () => sh);
const mm = vi.hoisted(() => ({ getPlan: vi.fn() }));
vi.mock('../lib/meals', () => mm);
import Shopping from './Shopping';

const it2 = (id: string, name: string, checked = false) => ({ id, name, checked, added_by: 'bethanyparker1706@gmail.com', created_at: '', checked_at: null });

beforeEach(() => {
  vi.clearAllMocks();
  sh.listShopping.mockResolvedValue([it2('1', 'Butter', true), it2('2', 'Garlic')]);
  sh.addShopping.mockResolvedValue(undefined);
  sh.setChecked.mockResolvedValue(undefined);
  sh.clearChecked.mockResolvedValue(undefined);
  sh.subscribeShopping.mockImplementation((cb: () => void) => { sh.live = cb; return () => {}; });
  mm.getPlan.mockResolvedValue({ shopping_list: ['Garlic', 'Vegetarian gravy granules'] });
});
const r = () => render(<MemoryRouter><Shopping today={new Date('2026-11-30T09:00:00')} /></MemoryRouter>);

test('to-buy first, ticked below; add, tick and clear', async () => {
  r();
  const rows = await screen.findAllByRole('checkbox');
  expect(rows.map((c) => c.getAttribute('aria-label'))).toEqual(['Garlic', 'Butter']);
  await userEvent.type(screen.getByLabelText(/add to the list/i), 'Milk{enter}');
  expect(sh.addShopping).toHaveBeenCalledWith(['Milk']);
  await userEvent.click(screen.getByRole('checkbox', { name: 'Garlic' }));
  expect(sh.setChecked).toHaveBeenCalledWith('2', true);
  await userEvent.click(screen.getByRole('button', { name: /clear ticked/i }));
  expect(sh.clearChecked).toHaveBeenCalled();
});

test('changes from the other phone appear straight away', async () => {
  r();
  await screen.findByText('Garlic');
  sh.listShopping.mockResolvedValue([it2('2', 'Garlic'), it2('3', 'Bread')]);
  await act(async () => sh.live!());
  expect(await screen.findByText('Bread')).toBeInTheDocument();
});

test('the meal plan’s list can be added, skipping what is already there', async () => {
  r();
  await screen.findByText('Garlic');
  await userEvent.click(screen.getByRole('button', { name: /add this week.s plan list/i }));
  await waitFor(() => expect(sh.addShopping).toHaveBeenCalledWith(['Vegetarian gravy granules']));
});
