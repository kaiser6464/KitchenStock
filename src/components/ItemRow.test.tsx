import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { vi, beforeEach } from 'vitest';
import { item } from '../test/fixtures';

const m = vi.hoisted(() => ({ useAmount: vi.fn(), markFinished: vi.fn(), markBinned: vi.fn() }));
vi.mock('../lib/stock', () => m);
vi.mock('../lib/photos', () => ({ resolvePhotoUrl: async () => null }));
import ItemRow from './ItemRow';

beforeEach(() => { vi.clearAllMocks(); m.useAmount.mockResolvedValue({}); });
const r = (i: ReturnType<typeof item>) => render(<MemoryRouter><ul><ItemRow item={i} onChange={() => {}} /></ul></MemoryRouter>);

test('counted items show −1 and use one', async () => {
  r(item({ name: 'Biltong', quantity: 4, unit: 'pack' }));
  expect(screen.getByText('×4 packs')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /use some/i })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /use one biltong/i }));
  expect(m.useAmount).toHaveBeenCalledWith(expect.objectContaining({ name: 'Biltong' }), 1);
});

test('measured items: Use some → ½ uses half', async () => {
  r(item({ name: 'Cream', quantity: 600, unit: 'ml' }));
  expect(screen.getByText('600 ml')).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: /use one/i })).not.toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: /use some cream/i }));
  await userEvent.click(screen.getByRole('button', { name: '½' }));
  expect(m.useAmount).toHaveBeenCalledWith(expect.objectContaining({ name: 'Cream' }), 300);
});

test('measured items: typed amount in the paired unit', async () => {
  r(item({ name: 'Chips', quantity: 1.7, unit: 'kg' }));
  await userEvent.click(screen.getByRole('button', { name: /use some chips/i }));
  await userEvent.type(screen.getByLabelText(/amount used/i), '250 g');
  await userEvent.click(screen.getByRole('button', { name: /^use$/i }));
  expect(m.useAmount).toHaveBeenCalledWith(expect.objectContaining({ name: 'Chips' }), 0.25);
});

test('measured items: All uses everything; nonsense shows a hint', async () => {
  r(item({ name: 'Butter', quantity: 500, unit: 'g' }));
  await userEvent.click(screen.getByRole('button', { name: /use some butter/i }));
  await userEvent.type(screen.getByLabelText(/amount used/i), 'lots');
  await userEvent.click(screen.getByRole('button', { name: /^use$/i }));
  expect(screen.getByText(/e\.g\. 150 g/i)).toBeInTheDocument();
  expect(m.useAmount).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'All' }));
  expect(m.useAmount).toHaveBeenCalledWith(expect.objectContaining({ name: 'Butter' }), 500);
});
