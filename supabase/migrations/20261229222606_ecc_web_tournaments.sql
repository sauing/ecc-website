begin;

create table public.ecc_web_tournaments (
  id uuid primary key,
  revision integer not null default 1 check (revision > 0),
  name text not null check (char_length(btrim(name)) between 1 and 120),
  event_date date not null,
  deadline date not null check (deadline <= event_date),
  description text not null check (char_length(btrim(description)) between 1 and 1000),
  fee numeric(9,2) not null check (fee between 0 and 9999999.99),
  fee_unit text not null check (char_length(btrim(fee_unit)) between 1 and 40),
  registration_url text not null check (char_length(registration_url) <= 2048 and registration_url ~ '^https://[^[:space:]@/]+'),
  venue text not null check (char_length(btrim(venue)) between 1 and 120),
  address text not null check (char_length(btrim(address)) between 1 and 250),
  poster_webp text,
  has_poster boolean generated always as (poster_webp is not null) stored,
  poster_width integer not null check (poster_width between 1 and 1600),
  poster_height integer not null check (poster_height between 1 and 1600),
  published boolean not null default false,
  updated_by uuid default auth.uid(),
  check (poster_webp is not null or id = '00000000-0000-4000-8000-000000030860'),
  check (poster_webp is null or (length(poster_webp) <= 409600 and poster_webp like 'UklGR%'))
);

alter table public.ecc_web_tournaments enable row level security;
revoke all on public.ecc_web_tournaments from public, anon, authenticated, service_role;
grant select (id, revision, name, event_date, deadline, description, fee, fee_unit,
  registration_url, venue, address, poster_webp, has_poster, poster_width, poster_height, published)
  on public.ecc_web_tournaments to anon, authenticated;
grant insert, update on public.ecc_web_tournaments to authenticated;

create policy tournament_public on public.ecc_web_tournaments
  for select to anon, authenticated using (published);
create policy tournament_public_guard on public.ecc_web_tournaments as restrictive
  for select to anon using (published);
create policy tournament_admin on public.ecc_web_tournaments
  for all to authenticated
  using (exists (select 1 from public.ecc_web_staff where user_id = (select auth.uid()) and active and role = 'admin'))
  with check (updated_by = (select auth.uid()) and exists (
    select 1 from public.ecc_web_staff where user_id = (select auth.uid()) and active and role = 'admin'
  ));
create policy tournament_read_guard on public.ecc_web_tournaments as restrictive
  for select to authenticated using (published or exists (
    select 1 from public.ecc_web_staff where user_id = (select auth.uid()) and active and role = 'admin'
  ));
create policy tournament_insert_guard on public.ecc_web_tournaments as restrictive
  for insert to authenticated with check (updated_by = (select auth.uid()) and exists (
    select 1 from public.ecc_web_staff where user_id = (select auth.uid()) and active and role = 'admin'
  ));
create policy tournament_update_guard on public.ecc_web_tournaments as restrictive
  for update to authenticated
  using (exists (select 1 from public.ecc_web_staff where user_id = (select auth.uid()) and active and role = 'admin'))
  with check (updated_by = (select auth.uid()) and exists (
    select 1 from public.ecc_web_staff where user_id = (select auth.uid()) and active and role = 'admin'
  ));

-- The original event uses the bundled poster until an admin replaces it.
insert into public.ecc_web_tournaments
  (id, name, event_date, deadline, description, fee, fee_unit, registration_url, venue, address, poster_width, poster_height, published)
values (
  '00000000-0000-4000-8000-000000030860', 'ECL 15th Edition Indoor Tournament',
  '2027-01-23', '2027-01-16',
  'Indoor cricket with six players per team and five overs per side. Cash prizes go to the winners and runners-up, with individual awards for best batter, best bowler and MVP.',
  150, 'per team', 'https://sportsplus.app/org/3652/tournament/30860/registration/tournament-info?selectedTeamTournamentsList=null&isTest=0',
  'Sporthal Frits Philips', 'Avignonlaan 1, 5627 GA Eindhoven', 1043, 1469, true
);
commit;
