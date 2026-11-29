alter table kitchen.shopping_items
  add column quantity numeric not null default 1 check (quantity > 0 and quantity <= 999),
  add column unit text check (unit in ('item','pack','tin','jar','bottle','bag','box','slice','portion','g','kg','ml','l')),
  add column section text not null default 'food' check (section in ('food','household'));
