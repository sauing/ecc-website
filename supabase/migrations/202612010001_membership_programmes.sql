begin;

create table public.ecc_web_programmes (
  id integer generated always as identity primary key,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  tag text not null check (char_length(btrim(tag)) between 1 and 80),
  description text not null check (char_length(btrim(description)) between 1 and 1000),
  starts_on date not null,
  ends_on date not null check (ends_on >= starts_on),
  fee text not null default '' check (char_length(fee) <= 180)
);

alter table public.ecc_web_programmes enable row level security;
revoke all on public.ecc_web_programmes from public, anon, authenticated;
grant select on public.ecc_web_programmes to anon, authenticated;
grant insert, delete on public.ecc_web_programmes to authenticated;

create policy catalogue_read on public.ecc_web_programmes for select to anon, authenticated using (true);
create policy catalogue_create on public.ecc_web_programmes for insert to authenticated with check (
  exists (select 1 from public.ecc_web_staff where user_id = (select auth.uid()) and active and role = 'admin')
);
create policy catalogue_delete on public.ecc_web_programmes for delete to authenticated using (
  exists (select 1 from public.ecc_web_staff where user_id = (select auth.uid()) and active and role = 'admin')
);

-- Import the programmes from the ECC registration page and the junior listings on its homepage.
insert into public.ecc_web_programmes (title, tag, description, starts_on, ends_on, fee) values
  ('Practice Membership Season 2027', 'Seniors Competitive', 'Practice sessions for the 2026–27 season, including indoor winter sessions for seniors.', '2026-10-31', '2027-10-31', '€180'),
  ('Senior Annual Membership Season 2027', 'Seniors Competitive', '2027 KNCB season registration and indoor winter practice for seniors.', '2026-10-31', '2027-10-31', '€300 early bird until 15 December, then €330 or more'),
  ('Student Membership Season 2027', 'Seniors Competitive', 'KNCB competition and indoor winter practice for full-time students under 23.', '2026-10-31', '2027-10-31', '€180'),
  ('T20 Membership Season 2027', 'Seniors Competitive', 'KNCB T20 competition and indoor winter practice for seniors.', '2026-10-31', '2027-10-31', '€200 early bird, then €230 or more'),
  ('Junior winter season (2026–2027) — Softball', 'Juniors Competitive', 'Indoor softball cricket on Saturdays, 2–4 pm at Gymzaal Vlokhovenseweg. Check the session dates with ECC before attending.', '2026-10-31', '2027-03-20', ''),
  ('Junior winter season (2026–2027) — Leather ball', 'Juniors Competitive', 'Indoor leather-ball cricket on Wednesdays, 6:30–8:30 pm at Indoor Sportcentrum Eindhoven.', '2026-10-28', '2027-03-17', '');

commit;
