begin;

-- The existing tournament_admin policy permits active administrators.
-- Keep this restriction even if another permissive policy is added later.
create policy tournament_delete_guard on public.ecc_web_tournaments as restrictive
  for delete to authenticated using (
    exists (
      select 1 from public.ecc_web_staff
      where user_id = (select auth.uid()) and active and role = 'admin'
    )
  );
grant delete on public.ecc_web_tournaments to authenticated;

commit;
