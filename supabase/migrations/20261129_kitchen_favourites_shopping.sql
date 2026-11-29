create table kitchen.favourite_meals (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 200),
  notes text check (char_length(notes) <= 4000),
  kcal int check (kcal between 0 and 5000),
  slot text check (slot in ('breakfast','lunch','dinner','snacks')),
  who text check (who in ('phil','bethany')),
  created_by text,
  created_at timestamptz not null default now()
);
create unique index favourite_meals_title_slot on kitchen.favourite_meals (lower(title), coalesce(slot, ''));

create table kitchen.shopping_items (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 200),
  checked boolean not null default false,
  added_by text,
  created_at timestamptz not null default now(),
  checked_at timestamptz
);

alter table kitchen.favourite_meals enable row level security;
alter table kitchen.shopping_items enable row level security;
create policy household_all on kitchen.favourite_meals for all to authenticated using (kitchen.is_member()) with check (kitchen.is_member());
create policy household_all on kitchen.shopping_items for all to authenticated using (kitchen.is_member()) with check (kitchen.is_member());
grant select, insert, update, delete on kitchen.favourite_meals, kitchen.shopping_items to authenticated;

alter publication supabase_realtime add table kitchen.shopping_items;
alter table kitchen.shopping_items replica identity full;
