import { supabase } from './supabase';

export interface TimerPush {
  id: string;
  /** When it should ring, in ms since 1970. */
  endsAt: number;
  title: string;
  body: string;
}

export type PushStatus = 'on' | 'off' | 'unsupported';

/** Public half of the app's push key pair (the private half is in the database vault). */
const VAPID_PUBLIC = 'BKB6UNdoOhHEUxSXfDpI5kBRmxqUMGQ33zaWgW-eNZjkIlSIMDpxJ8C0Q4GxynfqahM2Tgw-EHvema5_vI7tpR0';

let endpoint: string | null = null;

function keyBytes(b64url: string): Uint8Array {
  const b64 = b64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64url.length % 4)) % 4);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

const supported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

async function registration(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  const timeout = new Promise<null>((r) => setTimeout(() => r(null), 5000));
  return Promise.race([navigator.serviceWorker.ready, timeout]);
}

/** Asks for notification permission (call from a tap) and registers this phone for timer notifications. */
export async function enablePush(): Promise<PushStatus> {
  if (!supported()) return 'unsupported';
  if (Notification.permission === 'denied') return 'off';
  if (Notification.permission !== 'granted' && (await Notification.requestPermission()) !== 'granted') return 'off';
  const reg = await registration();
  if (!reg) return 'unsupported';
  const sub = (await reg.pushManager.getSubscription())
    ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID_PUBLIC) as BufferSource }));
  const j = sub.toJSON() as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  if (!j.endpoint || !j.keys?.p256dh || !j.keys.auth) return 'unsupported';
  const { error } = await supabase.from('push_subscriptions').upsert({ endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth });
  if (error) return 'unsupported';
  endpoint = j.endpoint;
  return 'on';
}

/** Saves (or moves) a timer so the server can ring it when the app is in the background. */
export async function scheduleTimer(t: TimerPush): Promise<void> {
  if (!endpoint) return;
  await supabase.from('timers').upsert({ id: t.id, endpoint, fire_at: new Date(t.endsAt).toISOString(), title: t.title, body: t.body, sent_at: null });
}

/** Cancels a timer on the server and clears its notification if it is showing. */
export async function cancelTimer(id: string): Promise<void> {
  if (endpoint) await supabase.from('timers').delete().eq('id', id);
  try {
    const reg = await registration();
    for (const n of (await reg?.getNotifications({ tag: `timer-${id}` })) ?? []) n.close();
  } catch { /* nothing showing */ }
}
