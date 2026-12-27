import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const admin = '00000000-0000-4000-8000-000000000001';
const moderator = '00000000-0000-4000-8000-000000000002';
const inactive = '00000000-0000-4000-8000-000000000003';
const member = '00000000-0000-4000-8000-000000000004';
const digest = 'a'.repeat(64), pin = 'b'.repeat(64);
await db.exec(`create role anon; create role authenticated; create role service_role;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('email',current_setting('request.jwt.claim.email',true))$$;
create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
grant usage on schema auth to authenticated;`);
for (const name of ['202611040001_admin_access','202611040002_admin_device_pins','202611040003_account_profiles','202611040004_profile_identity','202612010001_membership_programmes','20261227203001_restrict_ecc_web_access']) {
  await db.exec(await readFile(new URL('../supabase/migrations/'+name+'.sql', import.meta.url), 'utf8'));
}
await db.query('insert into public.ecc_web_staff values ($1,\'admin\',true),($2,\'moderator\',true),($3,\'admin\',false)',[admin,moderator,inactive]);
async function as(role, id='') {
  await db.exec('reset role; set role '+role);
  await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.email',$2,false)",[id,id+'@example.com']);
}
const profile = id => db.query("insert into public.ecc_web_profiles(user_id,address,phone,full_name,email) values ($1,'Test Street 10','+31612345678','QA Test',$2) on conflict(user_id) do update set phone=excluded.phone",[id,id+'@example.com']);
const programme = () => db.query("insert into public.ecc_web_programmes(title,tag,description,starts_on,ends_on) values ('QA Programme','Test','Synthetic test','2027-01-01','2027-02-01') returning id");
const count = async table => Number((await db.query('select count(*) from public.'+table)).rows[0].count);

test('anonymous catalogue remains readable; private data and writes are denied', async () => {
  await as('anon');
  assert.ok(await count('ecc_web_programmes') > 0);
  for (const table of ['ecc_web_staff','ecc_web_profiles','ecc_web_device_pins']) await assert.rejects(count(table),/permission denied/);
  await assert.rejects(programme(),/permission denied/);
});
test('account owner can create, read and upsert; cross-account and forged email are denied', async () => {
  await as('authenticated',member); await profile(member); await profile(member);
  assert.equal(await count('ecc_web_profiles'),1);
  await as('authenticated',admin); assert.equal(await count('ecc_web_profiles'),0);
  await assert.rejects(profile(member),/row-level security/);
  await profile(admin);
  await assert.rejects(db.query("update public.ecc_web_profiles set email='forged@example.com'"),/row-level security/);
  await assert.rejects(db.query('delete from public.ecc_web_profiles'),/permission denied/);
});
test('only active admins manage programmes; moderator and inactive staff retain read behavior', async () => {
  for (const id of [moderator,inactive,member]) {
    await as('authenticated',id); assert.equal(await count('ecc_web_staff'),id===moderator?1:0);
    await assert.rejects(programme(),/row-level security/);
    assert.equal((await db.query('delete from public.ecc_web_programmes returning id')).rows.length,0);
  }
  await as('authenticated',admin); assert.equal(await count('ecc_web_staff'),1);
  const {rows:[created]}=await programme();
  assert.equal((await db.query('delete from public.ecc_web_programmes where id=$1 returning id',[created.id])).rows.length,1);
});
test('device PIN server RPCs continue to enroll, verify and revoke; browser cannot access them', async () => {
  for (const role of ['anon','authenticated']) {
    await as(role,admin);
    await assert.rejects(db.query('select public.ecc_web_claim_pin($1,$2)',[digest,pin]),/permission denied/);
  }
  await as('service_role');
  await db.query('select public.ecc_web_set_pin($1,$2,$3)',[admin,digest,pin]);
  assert.equal((await db.query('select public.ecc_web_pin_available($1) as available',[digest])).rows[0].available,true);
  assert.equal((await db.query('select public.ecc_web_claim_pin($1,$2) as owner',[digest,pin])).rows[0].owner,admin);
  await db.query('select public.ecc_web_remove_pins($1)',[admin]);
  assert.equal((await db.query('select public.ecc_web_pin_available($1) as available',[digest])).rows[0].available,false);
});
test('accidental permissive policies cannot bypass the restrictive ownership or admin guard', async () => {
  await db.exec('reset role; create policy accidental_profile on public.ecc_web_profiles for all to authenticated using (true) with check (true); create policy accidental_staff on public.ecc_web_staff for select to authenticated using (true); create policy accidental_programme on public.ecc_web_programmes for all to authenticated using (true) with check (true);');
  await as('authenticated',member);
  assert.equal(await count('ecc_web_profiles'),1); assert.equal(await count('ecc_web_staff'),0);
  await assert.rejects(profile(admin),/row-level security/);
  await assert.rejects(programme(),/row-level security/);
  assert.equal((await db.query('delete from public.ecc_web_programmes returning id')).rows.length,0);
});
after(async()=>db.close());
