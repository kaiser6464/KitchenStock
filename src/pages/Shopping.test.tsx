import { render, screen, act, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi, beforeEach } from 'vitest';

const sh = vi.hoisted(() => ({ listShopping: vi.fn(), addShopping: vi.fn(), updateShopping: vi.fn(), deleteShopping: vi.fn(), setChecked: vi.fn(), clearChecked: vi.fn(), subscribeShopping: vi.fn(), live: null as null | (() => void) }));
vi.mock('../lib/shopping', async (orig) => ({ ...(await orig<typeof import('../lib/shopping')>()), ...sh }));
const mm = vi.hoisted(() => ({ getPlan: vi.fn() }));
vi.mock('../lib/meals', () => mm);
import Shopping from './Shopping';

const row = (id: string, name: string, p: object = {}) => ({ id, name, checked: false, quantity: 1, unit: null, section: 'food', added_by: 'bethanyparker1706@gmail.com', created_at: '', checked_at: null, ...p });

beforeEach(() => {
  vi.clearAllMocks();
  sh.listShopping.mockResolvedValue([
    row('1', 'Butter', { checked: true }), row('2', 'Garlic'), row('3', 'Milk', { quantity: 2, unit: 'bottle' }), row('4', 'Toilet roll', { section: 'household', quantity: 9, unit: 'pack' }),
  ]);
  for (const f of ['addShopping', 'updateShopping', 'deleteShopping', 'setChecked', 'clearChecked'] as const) sh[f].mockResolvedValue(undefined);
  sh.subscribeShopping.mockImplementation((cb: () => void) => { sh.live = cb; return () => {}; });
  mm.getPlan.mockResolvedValue({ shopping_list: ['Garlic', 'Vegetarian gravy granules'] });
});
const r = () => render(<MemoryRouter><Shopping today={new Date('2026-11-30T09:00:00')} /></MemoryRouter>);

test('food and household are separate, with quantities shown', async () => {
  r();
  const food = await screen.findByRole('region', { name: 'Food' });
  const home = screen.getByRole('region', { name: 'Household' });
  expect(within(food).getByText('×2 bottles')).toBeInTheDocument();
  expect(within(home).getByText('Toilet roll')).toBeInTheDocument();
  expect(within(home).getByText('×9 packs')).toBeInTheDocument();
});

test('add, tick and clear still work', async () => {
  r();
  await userEvent.type(await screen.findByLabelText(/add to the list/i), 'Bread{enter}');
  expect(sh.addShopping).toHaveBeenCalledWith([{ name: 'Bread', section: 'food' }]);
  await userEvent.click(screen.getByRole('checkbox', { name: 'Garlic' }));
  expect(sh.setChecked).toHaveBeenCalledWith('2', true);
  await userEvent.click(screen.getByRole('button', { name: /clear ticked/i }));
  expect(sh.clearChecked).toHaveBeenCalled();
});

test('adding something already on the list bumps its quantity instead', async () => {
  r();
  await userEvent.type(await screen.findByLabelText(/add to the list/i), 'milk{enter}');
  expect(sh.updateShopping).toHaveBeenCalledWith('3', { quantity: 3 });
  expect(sh.addShopping).not.toHaveBeenCalled();
});

test('− and + change the quantity; − at 1 asks before removing', async () => {
  r();
  await userEvent.click(await screen.findByRole('button', { name: 'More Milk' }));
  expect(sh.updateShopping).toHaveBeenCalledWith('3', { quantity: 3 });
  await userEvent.click(screen.getByRole('button', { name: 'Less Milk' }));
  expect(sh.updateShopping).toHaveBeenCalledWith('3', { quantity: 1 });
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
  await userEvent.click(screen.getByRole('button', { name: 'Less Garlic' }));
  expect(confirm).toHaveBeenCalled();
  expect(sh.deleteShopping).toHaveBeenCalledWith('2');
});

test('tap an item to edit name, quantity, unit and section, or delete it', async () => {
  r();
  await userEvent.click(await screen.findByRole('button', { name: 'Edit Garlic' }));
  const sheet = screen.getByRole('dialog', { name: /edit item/i });
  const name = within(sheet).getByLabelText(/^name/i);
  await userEvent.clear(name); await userEvent.type(name, 'Garlic bulbs');
  const qty = within(sheet).getByLabelText(/quantity/i);
  await userEvent.clear(qty); await userEvent.type(qty, '2');
  await userEvent.selectOptions(within(sheet).getByLabelText(/unit/i), 'item');
  await userEvent.click(within(sheet).getByRole('button', { name: /save/i }));
  expect(sh.updateShopping).toHaveBeenCalledWith('2', { name: 'Garlic bulbs', quantity: 2, unit: 'item', section: 'food' });
  await userEvent.click(screen.getByRole('button', { name: 'Edit Toilet roll' }));
  await userEvent.click(within(screen.getByRole('dialog', { name: /edit item/i })).getByRole('button', { name: /delete/i }));
  expect(sh.deleteShopping).toHaveBeenCalledWith('4');
});

test('household essentials are one tap away', async () => {
  r();
  await userEvent.click(await screen.findByRole('button', { name: /household essentials/i }));
  await userEvent.click(screen.getByRole('button', { name: 'Bin bags' }));
  expect(sh.addShopping).toHaveBeenCalledWith([{ name: 'Bin bags', section: 'household' }]);
  await userEvent.click(screen.getByRole('button', { name: 'Toilet roll' }));
  expect(sh.updateShopping).toHaveBeenCalledWith('4', { quantity: 10 });
});

test('changes from the other phone appear straight away', async () => {
  r();
  await screen.findByText('Garlic');
  sh.listShopping.mockResolvedValue([row('2', 'Garlic'), row('5', 'Eggs')]);
  await act(async () => sh.live!());
  expect(await screen.findByText('Eggs')).toBeInTheDocument();
});

test('the meal plan’s list can be added, skipping what is already there', async () => {
  r();
  await screen.findByText('Garlic');
  await userEvent.click(screen.getByRole('button', { name: /add this week.s plan list/i }));
  await waitFor(() => expect(sh.addShopping).toHaveBeenCalledWith([{ name: 'Vegetarian gravy granules', section: 'food' }]));
});
