# How Claude works with Kitchen Stock

Supabase project: **Household Money** (`kdxvfeukjzyaudcwuwvt`), schema **`kitchen`**. Use `execute_sql`.
App: https://kaiser6464.github.io/KitchenStock/

## Ocado import (after each delivery)
1. In the built-in browser open https://www.ocado.com/orders → the delivered order → "View order".
2. For each product read: name (the img `alt`), quantity (`1х`, `5х`), pack size, `EXP dd/mm/yy` (skip lines marked "Expired"/missing), image `src` (`…/300x300.jpg`).
3. Skip anything already imported: `select 1 from kitchen.items where ocado_order_ref = '<ref>' limit 1`.
4. Insert into "To put away" (location_id null) unless the space is obvious; tidy names (drop "M&S ", "Ocado ").
   - Chilled meat, dairy, cream, fresh ready meals, juice → Fridge. Lettuce, veg, fruit → Fridge – Salad Drawer.
   - Frozen (oven chips, frozen peppers, Quorn, frozen pizza) → leave null so they choose the drawer.
   - Crisps, crackling, lentil chips → Crisps Cupboard. Chocolate, wafers, bars → Sweet Cupboard. Tins, beans → Tin Cupboard. Spice kits, seasoning → Spice Cupboard. Wraps, buns, flatbreads → Bread Bin.
   - Fresh chilled items = `use_by`; ambient/frozen = `best_before`.
   - **Units** (must be one of: item, pack, tin, jar, bottle, bag, box, slice, portion, g, kg, ml, l):
     - Multipacks and things used whole → counted: crisps ×5 `pack`, biltong ×4 `pack`, sweet potatoes ×2 `item`, beans 1 `tin`, buns 4 `item`.
     - Things portioned out → measured, quantity × pack size: double cream 600 `ml`, butter 500 `g`, oven chips 1.7 `kg`, juice 1.5 `l`, mince 350 `g`.
     - Keep the pack size in the name for counted items (e.g. "Biltong 25g").
   - **category** (food type, shown as an icon when there's no photo): dairy, meat, fish, veg, fruit, bakery, frozen, tins, dry_goods, snacks, desserts, drinks, ready_meals, sauces_spices, breakfast, other.

```sql
insert into kitchen.items (name, quantity, unit, expiry_date, expiry_kind, image_url, source, ocado_order_ref, location_id)
values ('Double Cream', 600, 'ml', '2026-12-06', 'use_by', 'https://www.ocado.com/images-v3/…/300x300.jpg', 'ocado', '1567866437786',
        (select id from kitchen.locations where slug = 'fridge'));
```
To use stock up from chat, call `select kitchen.use_amount('<item id>', <amount in the item's unit>);`

Also add an `added` event per item:
```sql
insert into kitchen.item_events (item_id, action, amount, by_email)
select id, 'added', quantity, 'claude' from kitchen.items where ocado_order_ref = '<ref>';
```

## Reading stock for meal planning
```sql
select i.name, i.quantity, i.unit, i.expiry_date, i.expiry_kind, coalesce(l.name, 'To put away') as space
from kitchen.items i left join kitchen.locations l on l.id = i.location_id
where i.status = 'in_stock' order by i.expiry_date nulls last;
```

## Writing the week's meal plan
Phil: budget carnivore, ~1400–1500 kcal/day incl. snacks, no fish, varied. Bethany: vegetarian weekday dinners, 20–40 min, no aubergine or tofu (her breakfast/lunch/snacks are hers to fill in unless asked). Use soonest-expiring stock first.

`days` format (one entry per date, Monday-start week):
```json
{"2026-11-30": {"note": "Tonight, move to the fridge: …",
  "phil": {"breakfast": {"title": "…", "kcal": 430, "notes": "…"}, "lunch": {…}, "dinner": {…}, "snacks": {…}},
  "bethany": {"dinner": {"title": "…", "notes": "time + ingredients + method"}}}}
```
Every meal (snacks and simple ones included) gets a prep guide in `notes`, in this layout so the app's cooking view can page through it:
```
10 min
                      ← optional intro lines; a first line starting with a time shows as a chip
You need:
• 2 eggs
• 2 rashers bacon

Method:
1. One action per step, short enough to read at the hob.
2. …

Optional tip after a blank line.
```
Write cooking times in steps as `N min`, `N–M min`, `N sec`, `N hr` or `N min a side`: the app turns each into a timer button (a range starts at the lower number).
Edit one meal (safe while the app is in use): `select kitchen.set_meal('<week monday>', '<date>', 'phil'|'bethany', 'breakfast'|'lunch'|'dinner'|'snacks', '{"title": "…"}'::jsonb);` (null clears it).
Whole week: `insert into kitchen.meal_plans (week_start, days, shopping_list, notes) values (…) on conflict (week_start) do update set days = excluded.days, shopping_list = excluded.shopping_list, notes = excluded.notes;`

Favourites: `kitchen.favourite_meals` (title, notes, kcal, slot, who) — prefer these when planning.
Shopping list (shared, live on both phones): `kitchen.shopping_items` (name, checked). Add with `insert into kitchen.shopping_items (name, added_by) values ('Butter', 'claude');`
