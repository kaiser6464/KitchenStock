create table kitchen.products (
  barcode text primary key,
  name text not null,
  quantity numeric,
  unit text check (unit in ('item','pack','tin','jar','bottle','bag','box','slice','portion','g','kg','ml','l')),
  image_url text,
  source text not null default 'manual' check (source in ('openfoodfacts','manual','photo')),
  updated_at timestamptz not null default now()
);
alter table kitchen.products enable row level security;
create policy household_all on kitchen.products
  for all to authenticated using (kitchen.is_member()) with check (kitchen.is_member());
grant select, insert, update, delete on kitchen.products to authenticated;

alter table kitchen.items add column barcode text;
alter table kitchen.items add column needs_identify boolean not null default false;
create index items_identify_idx on kitchen.items(needs_identify) where needs_identify and status = 'in_stock';
