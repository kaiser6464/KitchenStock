import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { vi, beforeEach, afterEach } from 'vitest';

const push = vi.hoisted(() => ({ enablePush: vi.fn(), scheduleTimer: vi.fn(), cancelTimer: vi.fn() }));
vi.mock('../lib/push', () => push);
import CookView from './CookView';

const meal = {
  title: 'Curry',
  notes: '35 min\n\nYou need:\n• lentils\n\nMethod:\n1. Soften the onion 5 min.\n2. Simmer 20–25 min until soft.\n3. Fry the paneer 2 min a side.',
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'setTimeout', 'clearTimeout', 'Date'] });
  vi.setSystemTime(new Date('2026-12-09T18:00:00Z'));
  vi.clearAllMocks();
  push.enablePush.mockResolvedValue('on');
  push.scheduleTimer.mockResolvedValue(undefined);
  push.cancelTimer.mockResolvedValue(undefined);
});
afterEach(() => vi.useRealTimers());

const onClose = vi.fn();
function open() {
  render(<CookView meal={meal} heading="Dinner" onEdit={vi.fn()} onClose={onClose} />);
  const d = screen.getByRole('dialog', { name: 'Curry' });
  fireEvent.click(within(d).getByRole('button', { name: /start cooking/i }));
  return d;
}
const next = (d: HTMLElement) => fireEvent.click(within(d).getByRole('button', { name: /^next/i }));
const tick = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
const bar = () => screen.getByRole('region', { name: /timers/i });

test('a step shows a timer button for its time; starting it shows it in the timer bar', async () => {
  const d = open();
  next(d);
  fireEvent.click(within(d).getByRole('button', { name: /start 20–25 min timer/i }));
  await act(async () => {});
  expect(within(bar()).getByText('Step 2 · 20–25 min')).toBeInTheDocument();
  expect(within(bar()).getByText('20:00')).toBeInTheDocument();
  tick(65_000);
  expect(within(bar()).getByText('18:55')).toBeInTheDocument();
  expect(push.enablePush).toHaveBeenCalled();
  expect(push.scheduleTimer).toHaveBeenCalledWith(expect.objectContaining({ endsAt: Date.parse('2026-12-09T18:20:00Z'), title: 'Curry', body: 'Step 2 · 20–25 min is up' }));
});

test('timers keep running on other steps, and tapping one goes back to its step', async () => {
  const d = open();
  fireEvent.click(within(d).getByRole('button', { name: /start 5 min timer/i }));
  await act(async () => {});
  next(d); next(d);
  expect(within(d).getByText('Step 3 of 3')).toBeInTheDocument();
  tick(60_000);
  expect(within(bar()).getByText('4:00')).toBeInTheDocument();
  fireEvent.click(within(bar()).getByRole('button', { name: /^step 1 · 5 min/i }));
  expect(within(d).getByText('Step 1 of 3')).toBeInTheDocument();
});

test('when it reaches zero it rings; +1 min restarts it and Stop clears it', async () => {
  const vibrate = vi.fn(); Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
  const d = open();
  fireEvent.click(within(d).getByRole('button', { name: /start 5 min timer/i }));
  await act(async () => {});
  tick(5 * 60_000 + 500);
  expect(within(bar()).getByText(/time's up/i)).toBeInTheDocument();
  expect(vibrate).toHaveBeenCalled();
  fireEvent.click(within(bar()).getByRole('button', { name: /\+1 min/i }));
  await act(async () => {});
  expect(within(bar()).getByText('1:00')).toBeInTheDocument();
  expect(push.scheduleTimer).toHaveBeenCalledTimes(2);
  tick(61_000);
  fireEvent.click(within(bar()).getByRole('button', { name: /stop/i }));
  expect(screen.queryByRole('region', { name: /timers/i })).not.toBeInTheDocument();
  expect(push.cancelTimer).toHaveBeenCalled();
});

test('"a side" offers Turn over, then times the second side', async () => {
  const d = open();
  next(d); next(d);
  fireEvent.click(within(d).getByRole('button', { name: /start 2 min a side timer/i }));
  await act(async () => {});
  tick(120_500);
  fireEvent.click(within(bar()).getByRole('button', { name: /turn over/i }));
  expect(within(bar()).getByText('Step 3 · 2 min a side (side 2)')).toBeInTheDocument();
  expect(within(bar()).getByText('2:00')).toBeInTheDocument();
  tick(120_500);
  expect(within(bar()).getByText(/time's up/i)).toBeInTheDocument();
  expect(within(bar()).queryByRole('button', { name: /turn over/i })).not.toBeInTheDocument();
});

test('two timers ring separately', async () => {
  const d = open();
  fireEvent.click(within(d).getByRole('button', { name: /start 5 min timer/i }));
  next(d);
  fireEvent.click(within(d).getByRole('button', { name: /start 20–25 min timer/i }));
  await act(async () => {});
  tick(5 * 60_000 + 500);
  expect(within(bar()).getAllByText(/time's up/i)).toHaveLength(1);
  fireEvent.click(within(bar()).getByRole('button', { name: /stop/i }));
  expect(within(bar()).getByText('15:00')).toBeInTheDocument();
});

test('closing with a running timer asks first; Stop and close cancels it', async () => {
  const d = open();
  fireEvent.click(within(d).getByRole('button', { name: /start 5 min timer/i }));
  await act(async () => {});
  fireEvent.click(within(d).getByRole('button', { name: /^close$/i }));
  expect(onClose).not.toHaveBeenCalled();
  fireEvent.click(within(d).getByRole('button', { name: /keep cooking/i }));
  expect(within(bar()).getByText('5:00')).toBeInTheDocument();
  fireEvent.click(within(d).getByRole('button', { name: /^close$/i }));
  fireEvent.click(within(d).getByRole('button', { name: /stop and close/i }));
  expect(push.cancelTimer).toHaveBeenCalled();
  expect(onClose).toHaveBeenCalled();
});

test('timers work even when notifications are refused', async () => {
  push.enablePush.mockResolvedValue('off');
  const d = open();
  fireEvent.click(within(d).getByRole('button', { name: /start 5 min timer/i }));
  await act(async () => {});
  expect(push.scheduleTimer).not.toHaveBeenCalled();
  expect(within(bar()).getByText('5:00')).toBeInTheDocument();
  expect(within(d).getByText(/allow notifications/i)).toBeInTheDocument();
});

test("a step's timer button shows the time left instead of starting it twice", async () => {
  const d = open();
  fireEvent.click(within(d).getByRole('button', { name: /start 5 min timer/i }));
  await act(async () => {});
  tick(30_000);
  expect(within(d).queryByRole('button', { name: /start 5 min timer/i })).not.toBeInTheDocument();
  expect(within(d).getByRole('button', { name: /5 min timer running, 4:30 left/i })).toBeDisabled();
});
