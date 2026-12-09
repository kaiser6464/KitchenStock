import { vi, beforeEach, afterEach } from 'vitest';

const calls: { table: string; op: string; payload?: unknown; filters: unknown[] }[] = [];
function builder(table: string) {
  const rec = { table, op: 'select', payload: undefined as unknown, filters: [] as unknown[] };
  calls.push(rec);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const b: any = {
    upsert: (p: unknown) => { rec.op = 'upsert'; rec.payload = p; return b; },
    delete: () => { rec.op = 'delete'; return b; },
    eq: (...a: unknown[]) => { rec.filters.push(['eq', ...a]); return b; },
    then: (res: (v: unknown) => void) => res({ data: null, error: null }),
  };
  return b;
}
vi.mock('./supabase', () => ({ supabase: { from: (t: string) => builder(t) } }));

const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'P', auth: 'A' } }) };
const close = vi.fn();
const reg = {
  pushManager: { getSubscription: vi.fn(), subscribe: vi.fn() },
  getNotifications: vi.fn(async () => [{ close }]),
};
const requestPermission = vi.fn();

async function load() {
  vi.resetModules();
  return import('./push');
}

beforeEach(() => {
  calls.length = 0;
  vi.clearAllMocks();
  reg.pushManager.getSubscription.mockResolvedValue(null);
  reg.pushManager.subscribe.mockResolvedValue(sub);
  Object.defineProperty(navigator, 'serviceWorker', { value: { ready: Promise.resolve(reg) }, configurable: true });
  (window as unknown as Record<string, unknown>).PushManager = function PushManager() {};
  (window as unknown as Record<string, unknown>).Notification = { permission: 'default', requestPermission };
  requestPermission.mockResolvedValue('granted');
});
afterEach(() => {
  delete (window as unknown as Record<string, unknown>).PushManager;
  delete (window as unknown as Record<string, unknown>).Notification;
  delete (navigator as unknown as Record<string, unknown>).serviceWorker;
});

test('asks permission, subscribes with the app key and saves the subscription', async () => {
  const { enablePush } = await load();
  expect(await enablePush()).toBe('on');
  expect(requestPermission).toHaveBeenCalled();
  expect(reg.pushManager.subscribe).toHaveBeenCalledWith(expect.objectContaining({ userVisibleOnly: true }));
  expect(calls).toEqual([{ table: 'push_subscriptions', op: 'upsert', payload: { endpoint: sub.endpoint, p256dh: 'P', auth: 'A' }, filters: [] }]);
});

test('reuses an existing subscription', async () => {
  reg.pushManager.getSubscription.mockResolvedValue(sub);
  const { enablePush } = await load();
  expect(await enablePush()).toBe('on');
  expect(reg.pushManager.subscribe).not.toHaveBeenCalled();
});

test('refused or blocked permission is "off"; no push support is "unsupported"', async () => {
  requestPermission.mockResolvedValue('denied');
  expect(await (await load()).enablePush()).toBe('off');
  (window as unknown as { Notification: { permission: string } }).Notification.permission = 'denied';
  requestPermission.mockClear();
  expect(await (await load()).enablePush()).toBe('off');
  expect(requestPermission).not.toHaveBeenCalled();
  delete (window as unknown as Record<string, unknown>).PushManager;
  expect(await (await load()).enablePush()).toBe('unsupported');
});

test('schedule saves the timer against this phone; cancel deletes it and clears its notification', async () => {
  const { enablePush, scheduleTimer, cancelTimer } = await load();
  await enablePush();
  calls.length = 0;
  await scheduleTimer({ id: 't1', endsAt: Date.parse('2026-12-09T18:20:00Z'), title: 'Curry', body: 'Step 2 is up' });
  expect(calls[0]).toEqual({ table: 'timers', op: 'upsert', filters: [], payload: { id: 't1', endpoint: sub.endpoint, fire_at: '2026-12-09T18:20:00.000Z', title: 'Curry', body: 'Step 2 is up', sent_at: null } });
  await cancelTimer('t1');
  expect(calls[1]).toEqual({ table: 'timers', op: 'delete', payload: undefined, filters: [['eq', 'id', 't1']] });
  expect(reg.getNotifications).toHaveBeenCalledWith({ tag: 'timer-t1' });
  expect(close).toHaveBeenCalled();
});

test('scheduling before push is on does nothing', async () => {
  const { scheduleTimer } = await load();
  await scheduleTimer({ id: 't1', endsAt: 0, title: 'x', body: 'y' });
  expect(calls).toEqual([]);
});
