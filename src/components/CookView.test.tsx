import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, beforeEach, afterEach } from 'vitest';
import CookView from './CookView';

const meal = {
  title: 'Red lentil curry',
  notes: '35 min\n\nYou need:\n• 150g red lentils\n• 1 red onion\n\nMethod:\n1. Soften the onion.\n2. Add the lentils and simmer.\n\nGood for iron.',
};
const release = vi.fn().mockResolvedValue(undefined);
const request = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  request.mockResolvedValue({ release });
  Object.defineProperty(navigator, 'wakeLock', { value: { request }, configurable: true });
});
afterEach(() => { delete (navigator as unknown as Record<string, unknown>).wakeLock; });

const r = (m = meal, extra: Partial<{ onEdit: () => void; onClose: () => void }> = {}) => {
  const onEdit = extra.onEdit ?? vi.fn();
  const onClose = extra.onClose ?? vi.fn();
  render(<CookView meal={m} heading="Dinner · Bethany · Mon 7" onEdit={onEdit} onClose={onClose} />);
  return { onEdit, onClose, dialog: screen.getByRole('dialog', { name: m.title }) };
};

test('first page lists ingredients to tick off, the time and the tip', async () => {
  const { dialog } = r();
  expect(within(dialog).getByText('35 min')).toBeInTheDocument();
  const box = within(dialog).getByRole('checkbox', { name: '150g red lentils' });
  await userEvent.click(box);
  expect(box).toBeChecked();
  expect(within(dialog).getByText('Good for iron.')).toBeInTheDocument();
  expect(within(dialog).getByRole('button', { name: /start cooking/i })).toBeInTheDocument();
});

test('walks one step per page, Back returns, Done on the last step closes', async () => {
  const { dialog, onClose } = r();
  await userEvent.click(within(dialog).getByRole('button', { name: /start cooking/i }));
  expect(within(dialog).getByText('Step 1 of 2')).toBeInTheDocument();
  expect(within(dialog).getByText('Soften the onion.')).toBeInTheDocument();
  expect(within(dialog).queryByText('150g red lentils')).not.toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole('button', { name: /next/i }));
  expect(within(dialog).getByText('Step 2 of 2')).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole('button', { name: /back/i }));
  await userEvent.click(within(dialog).getByRole('button', { name: /back/i }));
  expect(within(dialog).getByRole('checkbox', { name: '1 red onion' })).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole('button', { name: /start cooking/i }));
  await userEvent.click(within(dialog).getByRole('button', { name: /next/i }));
  await userEvent.click(within(dialog).getByRole('button', { name: /done/i }));
  expect(onClose).toHaveBeenCalled();
});

test('ticks survive moving between pages', async () => {
  const { dialog } = r();
  await userEvent.click(within(dialog).getByRole('checkbox', { name: '1 red onion' }));
  await userEvent.click(within(dialog).getByRole('button', { name: /start cooking/i }));
  await userEvent.click(within(dialog).getByRole('button', { name: /back/i }));
  expect(within(dialog).getByRole('checkbox', { name: '1 red onion' })).toBeChecked();
});

test('swiping left and right moves between pages and never past the ends', () => {
  const { dialog } = r();
  const swipe = (dx: number) => {
    fireEvent.touchStart(dialog, { touches: [{ clientX: 200, clientY: 300 }] });
    fireEvent.touchEnd(dialog, { changedTouches: [{ clientX: 200 + dx, clientY: 300 }] });
  };
  swipe(120); // right on the first page: stays
  expect(within(dialog).getByRole('button', { name: /start cooking/i })).toBeInTheDocument();
  swipe(-120); swipe(-120); swipe(-120);
  expect(within(dialog).getByText('Step 2 of 2')).toBeInTheDocument();
  swipe(120);
  expect(within(dialog).getByText('Step 1 of 2')).toBeInTheDocument();
});

test('a meal with no steps shows what it has and a Done button', async () => {
  const { dialog, onClose } = r({ title: '2 fried eggs + 2 bacon', notes: undefined } as never);
  expect(within(dialog).queryByRole('button', { name: /start cooking/i })).not.toBeInTheDocument();
  expect(within(dialog).getByText(/no prep guide yet/i)).toBeInTheDocument();
  await userEvent.click(within(dialog).getByRole('button', { name: /done/i }));
  expect(onClose).toHaveBeenCalled();
});

test('Edit and Close buttons', async () => {
  const { dialog, onEdit, onClose } = r();
  await userEvent.click(within(dialog).getByRole('button', { name: /edit/i }));
  expect(onEdit).toHaveBeenCalled();
  await userEvent.click(within(dialog).getByRole('button', { name: /close/i }));
  expect(onClose).toHaveBeenCalled();
});

test('keeps the screen on while open and lets it go after', async () => {
  const { unmount } = render(<CookView meal={meal} heading="x" onEdit={vi.fn()} onClose={vi.fn()} />);
  expect(request).toHaveBeenCalledWith('screen');
  await Promise.resolve(); await Promise.resolve();
  unmount();
  expect(release).toHaveBeenCalled();
});

test('no wake lock support is fine', () => {
  delete (navigator as unknown as Record<string, unknown>).wakeLock;
  expect(() => r()).not.toThrow();
});
