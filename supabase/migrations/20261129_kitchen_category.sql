alter table kitchen.items add column category text check (category in
  ('dairy','meat','fish','veg','fruit','bakery','frozen','tins','dry_goods','snacks','desserts','drinks','ready_meals','sauces_spices','breakfast','other'));
