-- Membership now requires a real auth user with a confirmed email,
-- not just an email claim on the token.
create or replace function kitchen.is_member()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from auth.users u
    join kitchen.household_members m on m.email = lower(u.email)
    where u.id = auth.uid()
      and u.email_confirmed_at is not null
  );
$$;
