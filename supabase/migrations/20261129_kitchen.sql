-- Kitchen Stock: schema, row-level security, seed data
create schema if not exists kitchen;

create table kitchen.household_members (
  email text primary key
);

create or replace function kitchen.is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from kitchen.household_members m
    where m.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

create table kitchen.locations (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  kind text not null default 'cupboard' check (kind in ('fridge','freezer','cupboard','other')),
  slug text not null unique,
  sort_order int not null default 0,
  last_stocktake_at timestamptz
);

create table kitchen.items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  location_id uuid references kitchen.locations(id) on delete set null,
  quantity numeric not null default 1 check (quantity >= 0),
  unit text not null default 'item',
  expiry_date date,
  expiry_kind text not null default 'none' check (expiry_kind in ('use_by','best_before','none')),
  image_url text,
  source text not null default 'manual' check (source in ('ocado','manual')),
  ocado_order_ref text,
  status text not null default 'in_stock' check (status in ('in_stock','finished','binned')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index items_location_idx on kitchen.items(location_id) where status = 'in_stock';
create index items_expiry_idx on kitchen.items(expiry_date) where status = 'in_stock';

create table kitchen.item_events (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references kitchen.items(id) on delete cascade,
  action text not null check (action in ('added','used','finished','binned','moved','edited')),
  amount numeric,
  by_email text,
  at timestamptz not null default now()
);
create index item_events_item_idx on kitchen.item_events(item_id);

create table kitchen.meal_plans (
  id uuid primary key default gen_random_uuid(),
  week_start date not null unique,
  days jsonb not null default '{}'::jsonb,
  shopping_list jsonb not null default '[]'::jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function kitchen.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end; $$;

create trigger items_touch before update on kitchen.items
  for each row execute function kitchen.touch_updated_at();
create trigger meal_plans_touch before update on kitchen.meal_plans
  for each row execute function kitchen.touch_updated_at();

-- Row-level security: only household members
alter table kitchen.household_members enable row level security;
alter table kitchen.locations enable row level security;
alter table kitchen.items enable row level security;
alter table kitchen.item_events enable row level security;
alter table kitchen.meal_plans enable row level security;

create policy members_read on kitchen.household_members
  for select to authenticated using (kitchen.is_member());
create policy household_all on kitchen.locations
  for all to authenticated using (kitchen.is_member()) with check (kitchen.is_member());
create policy household_all on kitchen.items
  for all to authenticated using (kitchen.is_member()) with check (kitchen.is_member());
create policy household_all on kitchen.item_events
  for all to authenticated using (kitchen.is_member()) with check (kitchen.is_member());
create policy household_all on kitchen.meal_plans
  for all to authenticated using (kitchen.is_member()) with check (kitchen.is_member());

grant usage on schema kitchen to authenticated;
grant select, insert, update, delete on all tables in schema kitchen to authenticated;
grant execute on function kitchen.is_member() to authenticated;
revoke all on schema kitchen from anon;

-- Photos bucket (private)
insert into storage.buckets (id, name, public)
values ('kitchen-photos', 'kitchen-photos', false)
on conflict (id) do nothing;

create policy kitchen_photos_select on storage.objects for select to authenticated
  using (bucket_id = 'kitchen-photos' and kitchen.is_member());
create policy kitchen_photos_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'kitchen-photos' and kitchen.is_member());
create policy kitchen_photos_update on storage.objects for update to authenticated
  using (bucket_id = 'kitchen-photos' and kitchen.is_member());
create policy kitchen_photos_delete on storage.objects for delete to authenticated
  using (bucket_id = 'kitchen-photos' and kitchen.is_member());

-- Seed
insert into kitchen.household_members (email) values
  ('philparker32@gmail.com'), ('bethanyparker1706@gmail.com');

insert into kitchen.locations (name, kind, slug, sort_order) values
  ('Fridge', 'fridge', 'fridge', 1),
  ('Fridge – Salad Drawer', 'fridge', 'fridge-salad-drawer', 2),
  ('Freezer Top Drawer', 'freezer', 'freezer-top-drawer', 3),
  ('Freezer Bottom Drawer', 'freezer', 'freezer-bottom-drawer', 4),
  ('Spice Cupboard', 'cupboard', 'spice-cupboard', 5),
  ('Sweet Cupboard', 'cupboard', 'sweet-cupboard', 6),
  ('Crisps Cupboard', 'cupboard', 'crisps-cupboard', 7),
  ('Tin Cupboard', 'cupboard', 'tin-cupboard', 8),
  ('Bread Bin', 'other', 'bread-bin', 9);
