begin;

create function public.ecc_web_list_member_profiles(page_offset integer, search_term text)
returns table (user_id uuid, full_name text, email text, phone text, address text)
language plpgsql stable security definer set search_path = '' as $$
declare
  term text := lower(left(trim(coalesce(search_term, '')), 160));
begin
  if not exists (
    select 1 from public.ecc_web_staff staff
    join auth.users account on account.id = staff.user_id
    where staff.user_id = (select auth.uid()) and staff.active
      and staff.role = 'admin' and account.email_confirmed_at is not null
  ) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  return query
    select profile.user_id, profile.full_name, profile.email, profile.phone, profile.address
    from public.ecc_web_profiles profile
    where term = ''
       or strpos(lower(profile.full_name), term) > 0
       or strpos(lower(profile.email), term) > 0
       or strpos(profile.phone, term) > 0
    order by profile.full_name, profile.user_id
    offset greatest(page_offset, 0)
    limit 26;
end;
$$;

create function public.ecc_web_change_member_profile(
  target_id uuid, operation text, expected jsonb, details jsonb
)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  current_profile public.ecc_web_profiles;
begin
  if not exists (
    select 1 from public.ecc_web_staff staff
    join auth.users account on account.id = staff.user_id
    where staff.user_id = (select auth.uid()) and staff.active
      and staff.role = 'admin' and account.email_confirmed_at is not null
  ) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  select * into current_profile from public.ecc_web_profiles where user_id = target_id for update;
  if not found or current_profile.full_name is distinct from (expected->>'fullName')
    or current_profile.email is distinct from (expected->>'email')
    or current_profile.phone is distinct from (expected->>'phone')
    or current_profile.address is distinct from (expected->>'address')
  then
    return false;
  end if;

  case operation
    when 'update' then
      update public.ecc_web_profiles
        set full_name = trim(details->>'fullName'), phone = details->>'phone', address = trim(details->>'address')
        where user_id = target_id;
    when 'delete' then
      delete from public.ecc_web_profiles where user_id = target_id;
    else
      raise exception 'Invalid member profile action' using errcode = '22023';
  end case;
  return true;
end;
$$;

revoke all on function public.ecc_web_list_member_profiles(integer,text),
  public.ecc_web_change_member_profile(uuid,text,jsonb,jsonb)
  from public, anon, authenticated, service_role;
grant execute on function public.ecc_web_list_member_profiles(integer,text),
  public.ecc_web_change_member_profile(uuid,text,jsonb,jsonb) to authenticated;

commit;
