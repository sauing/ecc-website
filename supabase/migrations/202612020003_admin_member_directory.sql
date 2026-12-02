begin;

create function public.ecc_web_list_member_profiles(page_offset integer)
returns table (user_id uuid, full_name text, email text, phone text, address text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (
    select 1
    from public.ecc_web_staff staff
    join auth.users account on account.id = staff.user_id
    where staff.user_id = (select auth.uid())
      and staff.active
      and staff.role = 'admin'
      and account.email_confirmed_at is not null
  ) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  return query
    select profile.user_id, profile.full_name, profile.email, profile.phone, profile.address
    from public.ecc_web_profiles profile
    order by profile.full_name, profile.user_id
    offset greatest(page_offset, 0)
    limit 26;
end;
$$;

revoke all on function public.ecc_web_list_member_profiles(integer)
  from public, anon, authenticated, service_role;
grant execute on function public.ecc_web_list_member_profiles(integer) to authenticated;

commit;
