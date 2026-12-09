// Supabase Edge Function: sends phone notifications for cooking timers that are due.
// Called every 10 seconds by the kitchen-timer-push cron job (only when something is due),
// with a shared secret header. Keys live in Vault and are read with the service role.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';
import { buildPayload, isGone } from './logic.ts';

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ ok: false }, 405);
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { db: { schema: 'kitchen' } });

  const { data: sec, error: secErr } = await admin.rpc('timer_push_secrets');
  if (secErr || !sec?.kitchen_timer_cron_secret) return json({ ok: false, reason: 'not_configured' }, 500);
  if (req.headers.get('x-cron-secret') !== sec.kitchen_timer_cron_secret) return json({ ok: false }, 401);
  webpush.setVapidDetails('https://kaiser6464.github.io/KitchenStock/', sec.kitchen_vapid_public, sec.kitchen_vapid_private);

  // Claim due timers in one statement so overlapping runs never send twice.
  const soon = new Date(Date.now() + 2000).toISOString();
  const { data: due, error } = await admin.from('timers')
    .update({ sent_at: new Date().toISOString() })
    .is('sent_at', null).lte('fire_at', soon)
    .select('id, endpoint, title, body');
  if (error) return json({ ok: false, reason: error.message }, 500);

  let sent = 0;
  if (due?.length) {
    const { data: subs } = await admin.from('push_subscriptions').select('endpoint, p256dh, auth').in('endpoint', [...new Set(due.map((d) => d.endpoint))]);
    const byEndpoint = new Map((subs ?? []).map((s) => [s.endpoint, s]));
    await Promise.all(due.map(async (t) => {
      const s = byEndpoint.get(t.endpoint);
      if (!s) return;
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, buildPayload(t), { TTL: 300, urgency: 'high' });
        sent++;
      } catch (e) {
        if (isGone(e)) await admin.from('push_subscriptions').delete().eq('endpoint', s.endpoint);
        else console.error('push failed', (e as Error).message);
      }
    }));
  }

  await admin.from('timers').delete().lt('created_at', new Date(Date.now() - 86_400_000).toISOString());
  return json({ ok: true, due: due?.length ?? 0, sent });
});
