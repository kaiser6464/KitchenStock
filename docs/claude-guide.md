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
Phil: budget carnivore, ~1500 kcal/day incl. snacks, no fish, varied. Bethany: vegetarian weekday dinners, 20–30 min, no aubergine or tofu. Use soonest-expiring stock first; list gaps in `shopping_list`.
```sql
insert into kitchen.meal_plans (week_start, days, shopping_list, notes)
values ('2026-11-30', '{"2026-11-30": {"phil": {"title": "Bacon & eggs", "uses": ["Streaky Bacon"]}, "bethany": {"title": "Paneer butter curry", "uses": ["Paneer", "Butter Chicken Sauce Kit"]}}}'::jsonb,
        '["Eggs x12"]'::jsonb, 'Use the cream by Sat')
on conflict (week_start) do update set days = excluded.days, shopping_list = excluded.shopping_list, notes = excluded.notes;
```
`week_start` is always the Monday. `days` keys are ISO dates; each person's meal has `title`, optional `notes`, optional `uses` (item names).
