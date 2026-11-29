create or replace function kitchen.set_meal(p_week date, p_date date, p_who text, p_slot text, p_meal jsonb)
returns kitchen.meal_plans
language plpgsql
security invoker
set search_path = ''
as $$
declare
  d text := p_date::text;
  r kitchen.meal_plans;
begin
  if p_who not in ('phil', 'bethany') then raise exception 'Unknown person'; end if;
  if p_slot not in ('breakfast', 'lunch', 'dinner', 'snacks') then raise exception 'Unknown meal'; end if;
  if p_date < p_week or p_date > p_week + 6 then raise exception 'Date is not in that week'; end if;
  if p_meal is not null and coalesce(btrim(p_meal->>'title'), '') = '' then raise exception 'A meal needs a name'; end if;
  insert into kitchen.meal_plans (week_start, days) values (p_week, '{}'::jsonb) on conflict (week_start) do nothing;
  update kitchen.meal_plans m set days =
    case when p_meal is null then m.days #- array[d, p_who, p_slot]
    else jsonb_set(
           jsonb_set(
             jsonb_set(m.days, array[d], coalesce(m.days->d, '{}'::jsonb)),
             array[d, p_who], coalesce(m.days->d->p_who, '{}'::jsonb)),
           array[d, p_who, p_slot], p_meal)
    end
  where m.week_start = p_week
  returning * into r;
  if r.id is null then raise exception 'Plan not found'; end if;
  return r;
end;
$$;
revoke all on function kitchen.set_meal(date, date, text, text, jsonb) from public, anon;
grant execute on function kitchen.set_meal(date, date, text, text, jsonb) to authenticated;
