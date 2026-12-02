begin;

-- Login and profile updates use authenticated sessions. The PIN functions
-- access staff records with their owner's permissions.
revoke all privileges on table public.ecc_web_profiles, public.ecc_web_staff
  from service_role;

commit;
