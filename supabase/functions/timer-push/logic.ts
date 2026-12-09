export interface DueTimer { id: string; title: string; body: string }

/** What the service worker gets: it shows this as the notification. */
export function buildPayload(t: DueTimer): string {
  return JSON.stringify({ title: t.title, body: t.body, tag: `timer-${t.id}`, url: '/KitchenStock/#/plan' });
}

/** The push service says this phone no longer wants pushes (app uninstalled, permission removed). */
export function isGone(err: unknown): boolean {
  const code = (err as { statusCode?: number } | null)?.statusCode;
  return code === 404 || code === 410;
}
