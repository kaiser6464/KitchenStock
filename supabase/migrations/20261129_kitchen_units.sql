-- Standard units, and decrements done atomically in the database.
update kitchen.items set unit = 'item'
  where unit not in ('item','pack','tin','jar','bottle','bag','box','slice','portion','g','kg','ml','l');
alter table kitchen.items add constraint items_unit_check
  check (unit in ('item','pack','tin','jar','bottle','bag','box','slice','portion','g','kg','ml','l'));

create or replace function kitchen.use_amount(p_item uuid, p_amount numeric)
returns kitchen.items
language plpgsql
security invoker
set search_path = ''
as $$
declare
  r kitchen.items;
begin
  if p_amount is null or p_amount <= 0 then
    raise exception 'Amount must be more than 0';
  end if;
  update kitchen.items
     set quantity = greatest(0, quantity - p_amount),
         status = case when quantity - p_amount <= 0 then 'finished' else status end
   where id = p_item and status = 'in_stock'
  returning * into r;
  if r.id is null then
    raise exception 'Item not found or already used up';
  end if;
  insert into kitchen.item_events (item_id, action, amount, by_email)
  values (r.id, case when r.status = 'finished' then 'finished' else 'used' end, p_amount,
          lower(auth.jwt() ->> 'email'));
  return r;
end;
$$;

revoke all on function kitchen.use_amount(uuid, numeric) from public, anon;
grant execute on function kitchen.use_amount(uuid, numeric) to authenticated;
