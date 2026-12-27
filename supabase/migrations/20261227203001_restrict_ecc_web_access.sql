-- Defense in depth: restrictive policies remain effective even if a future
-- permissive policy is added. Preserve the existing website access contract.
begin;
set local lock_timeout = '3s';

alter table public.ecc_web_staff enable row level security;
alter table public.ecc_web_profiles enable row level security;
alter table public.ecc_web_programmes enable row level security;
alter table public.ecc_web_device_pins enable row level security;

revoke all on public.ecc_web_staff, public.ecc_web_profiles, public.ecc_web_programmes
  from public, anon, authenticated;
grant select on public.ecc_web_staff to authenticated;
grant select, insert, update on public.ecc_web_profiles to authenticated;
grant select on public.ecc_web_programmes to anon, authenticated;
grant insert, delete on public.ecc_web_programmes to authenticated;

create policy staff_access_guard on public.ecc_web_staff as restrictive
  for select to authenticated using (user_id = (select auth.uid()) and active);
create policy profile_read_guard on public.ecc_web_profiles as restrictive
  for select to authenticated using (user_id = (select auth.uid()));
create policy profile_insert_guard on public.ecc_web_profiles as restrictive
  for insert to authenticated with check (
    user_id = (select auth.uid()) and email = lower((select auth.jwt())->>'email')
  );
create policy profile_update_guard on public.ecc_web_profiles as restrictive
  for update to authenticated using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()) and email = lower((select auth.jwt())->>'email'));
create policy programme_create_guard on public.ecc_web_programmes as restrictive
  for insert to authenticated with check (
    exists (select 1 from public.ecc_web_staff where user_id = (select auth.uid()) and active and role = 'admin')
  );
create policy programme_delete_guard on public.ecc_web_programmes as restrictive
  for delete to authenticated using (
    exists (select 1 from public.ecc_web_staff where user_id = (select auth.uid()) and active and role = 'admin')
  );

-- Device PINs have no frontend table access. Only the server's narrow RPCs
-- may handle credentials. Retain the existing service-only function contract.
revoke all on public.ecc_web_device_pins from public, anon, authenticated, service_role;
create policy device_pin_client_guard on public.ecc_web_device_pins as restrictive
  for all to anon, authenticated using (false) with check (false);
revoke all on function public.ecc_web_set_pin(uuid,text,text,text),
  public.ecc_web_pin_available(text), public.ecc_web_claim_pin(text,text),
  public.ecc_web_remove_pins(uuid) from public, anon, authenticated;
grant execute on function public.ecc_web_set_pin(uuid,text,text,text),
  public.ecc_web_pin_available(text), public.ecc_web_claim_pin(text,text),
  public.ecc_web_remove_pins(uuid) to service_role;
commit;
