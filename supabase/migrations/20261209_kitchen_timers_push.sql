-- Phone notifications for cooking timers.
-- The app saves each running timer; a cron job checks every 10 seconds and, only when one is due,
-- calls the timer-push Edge Function, which sends the Web Push and marks it sent.

create table kitchen.push_subscriptions (
  endpoint text primary key check (endpoint like 'https://%' and char_length(endpoint) <= 1000),
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  email text default (auth.jwt() ->> 'email'),
  created_at timestamptz not null default now()
);

create table kitchen.timers (
  id uuid primary key,
  endpoint text not null references kitchen.push_subscriptions (endpoint) on delete cascade,
  fire_at timestamptz not null,
  title text not null check (char_length(title) <= 200),
  body text not null check (char_length(body) <= 300),
  sent_at timestamptz,
  created_by text default (auth.jwt() ->> 'email'),
  created_at timestamptz not null default now()
);
create index timers_due on kitchen.timers (fire_at) where sent_at is null;

alter table kitchen.push_subscriptions enable row level security;
alter table kitchen.timers enable row level security;
create policy household_all on kitchen.push_subscriptions for all to authenticated using (kitchen.is_member()) with check (kitchen.is_member());
create policy household_all on kitchen.timers for all to authenticated using (kitchen.is_member()) with check (kitchen.is_member());
grant select, insert, update, delete on kitchen.push_subscriptions, kitchen.timers to authenticated;
grant select, update, delete on kitchen.push_subscriptions, kitchen.timers to service_role;

-- The shared secret lives in Vault (added separately, never in this file) under this name.
create or replace function kitchen.ring_due_timers() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from kitchen.timers where sent_at is null and fire_at <= now() + interval '2 seconds') then
    perform net.http_post(
      url := 'https://kdxvfeukjzyaudcwuwvt.supabase.co/functions/v1/timer-push',
      headers := jsonb_build_object(
        'Content-Type', 'application/json',
        'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'kitchen_timer_cron_secret')
      ),
      body := '{}'::jsonb,
      timeout_milliseconds := 8000
    );
  end if;
end $$;
revoke all on function kitchen.ring_due_timers() from public, anon, authenticated;

select cron.schedule('kitchen-timer-push', '10 seconds', 'select kitchen.ring_due_timers()');

-- The timer-push function reads its keys from Vault through this, using the service role only.
create or replace function kitchen.timer_push_secrets() returns jsonb
language sql security definer set search_path = '' as $$
  select jsonb_object_agg(name, decrypted_secret) from vault.decrypted_secrets
  where name in ('kitchen_timer_cron_secret', 'kitchen_vapid_public', 'kitchen_vapid_private');
$$;
revoke all on function kitchen.timer_push_secrets() from public, anon, authenticated;
grant execute on function kitchen.timer_push_secrets() to service_role;
grant usage on schema kitchen to service_role;
