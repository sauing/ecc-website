import { test, after } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { accountPinDigest, newDeviceSecret, deviceDigest, pinDigest, validDeviceSecret } from "../lib/admin/pin-crypto.ts";
const db = new PGlite();
const admin = "00000000-0000-4000-8000-000000000001";
const moderator = "00000000-0000-4000-8000-000000000002";
const pepper = "local-test-only-secret-never-used-in-the-application-1234";
const secret = newDeviceSecret(), device = deviceDigest(secret), correct = pinDigest(secret,"001234",pepper), wrong = pinDigest(secret,"111111",pepper);
await db.exec(`create role anon; create role authenticated; create role service_role bypassrls; create schema auth;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
create function auth.jwt() returns jsonb language sql stable as $$select jsonb_build_object('email',current_setting('request.jwt.claim.email',true))$$;
create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
grant usage on schema auth to authenticated;`);
for (const file of ["202611040001_admin_access.sql", "202611040002_admin_device_pins.sql", "202611040003_account_profiles.sql", "202611040004_profile_identity.sql"]) await db.exec(await readFile(new URL(`../supabase/migrations/${file}`,import.meta.url),"utf8"));
await db.exec("grant all on public.ecc_web_profiles, public.ecc_web_staff to service_role");
await db.exec(await readFile(new URL("../supabase/migrations/202612020001_limit_ecc_service_role.sql", import.meta.url), "utf8"));
await db.query("insert into public.ecc_web_staff values($1,'admin',true),($2,'moderator',true)",[admin,moderator]);
const service = () => db.exec("reset role; set role service_role");
const setup = (id=admin, hash=device, pin=correct, previous=null) => db.query("select public.ecc_web_set_pin($1,$2,$3,$4)",[id,hash,pin,previous]);
const claim = async (hash=device,pin=correct) => (await db.query("select public.ecc_web_claim_pin($1,$2) as id",[hash,pin])).rows[0].id;
const available = async () => (await db.query("select public.ecc_web_pin_available($1) as available",[device])).rows[0].available;

test("PIN protection depends on both browser secret and server secret",()=>{
  assert.equal(validDeviceSecret(secret),true);assert.notEqual(secret,newDeviceSecret());
  assert.equal(device.length,64);assert.equal(correct.length,64);assert.notEqual(correct,wrong);
  assert.notEqual(correct,pinDigest(newDeviceSecret(),"001234",pepper));
  assert.notEqual(correct,pinDigest(secret,"001234",pepper+"other"));
  assert.throws(()=>pinDigest(secret,"001234","short"));
});
test("quick login adds only one five-column table",async()=>{
  const {rows}=await db.query("select table_name,column_name from information_schema.columns where table_schema='public' and table_name like 'ecc_web_%'");
  assert.deepEqual([...new Set(rows.map(row=>row.table_name))].sort(),["ecc_web_device_pins","ecc_web_profiles","ecc_web_staff"]);
  assert.equal(rows.filter(row=>row.table_name==='ecc_web_device_pins').length,5);
});
test("the PIN server role has no direct profile or staff grants and signed-in access still works", async () => {
  const { rows } = await db.query(`
    select table_name, grantee, privilege_type
    from information_schema.role_table_grants
    where table_schema = 'public'
      and table_name in ('ecc_web_profiles', 'ecc_web_staff')
      and grantee in ('authenticated', 'service_role')
    order by table_name, privilege_type
  `);
  assert.deepEqual(rows.map(row => [row.table_name, row.grantee, row.privilege_type]), [
    ["ecc_web_profiles", "authenticated", "INSERT"],
    ["ecc_web_profiles", "authenticated", "SELECT"],
    ["ecc_web_profiles", "authenticated", "UPDATE"],
    ["ecc_web_staff", "authenticated", "SELECT"],
  ]);
  await service();
  await assert.rejects(db.query("select * from public.ecc_web_profiles"), /permission denied/);
  await assert.rejects(db.query("select * from public.ecc_web_staff"), /permission denied/);
  await db.exec("reset role; set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub', $1, false), set_config('request.jwt.claim.email', $2, false)", [admin, "admin@example.invalid"]);
  assert.deepEqual((await db.query("select role from public.ecc_web_staff")).rows, [{ role: "admin" }]);
  const saveProfile = `
    insert into public.ecc_web_profiles (user_id, address, phone, full_name, email)
    values ($1, $2, '+31612345678', 'Example Admin', 'admin@example.invalid')
    on conflict (user_id) do update set address = excluded.address
  `;
  await db.query(saveProfile, [admin, "Example Street 1"]);
  await db.query(saveProfile, [admin, "Example Street 2"]);
  assert.deepEqual((await db.query("select address from public.ecc_web_profiles")).rows, [{ address: "Example Street 2" }]);
});
test("browser clients cannot read PIN hashes or execute privileged PIN functions",async()=>{
  for(const role of ["anon","authenticated"]){
    await db.exec(`reset role; set role ${role}`);
    await assert.rejects(db.query("select * from public.ecc_web_device_pins"),/permission denied/);
    await assert.rejects(setup(),/permission denied/);
    await assert.rejects(claim(),/permission denied/);
    await assert.rejects(db.query("select public.ecc_web_remove_pins($1)",[admin]),/permission denied/);
    await assert.rejects(db.query("select public.ecc_web_pin_available($1)",[device]),/permission denied/);
  }
});
test("only an active admin can enroll; a browser secret is required for quick login",async()=>{
  await service();await assert.rejects(setup(moderator),/Administrator required/);
  await setup();assert.equal(await available(),true);assert.equal(await claim(),admin);
  assert.equal(await claim(deviceDigest(newDeviceSecret())),null);
});
test("five wrong PIN attempts disable the credential, including a subsequent correct PIN",async()=>{
  await service();
  await Promise.all(Array.from({length:5},()=>claim(device,wrong)));
  assert.equal(await available(),false);assert.equal(await claim(),null);
  await db.exec("reset role");
  const {rows}=await db.query("select failed_attempts from public.ecc_web_device_pins where device_hash=$1",[device]);
  assert.equal(rows[0].failed_attempts,5);
});
test("replacement removes the old browser credential and successful login resets failures",async()=>{
  await service();const nextSecret=newDeviceSecret(), nextDevice=deviceDigest(nextSecret), nextPin=pinDigest(nextSecret,"001234",pepper);
  await setup(admin,nextDevice,nextPin,device);assert.equal(await claim(),null);
  assert.equal(await claim(nextDevice,wrong),null);assert.equal(await claim(nextDevice,nextPin),admin);
  await db.exec("reset role");
  assert.equal((await db.query("select failed_attempts from public.ecc_web_device_pins where device_hash=$1",[nextDevice])).rows[0].failed_attempts,0);
});
test("expired credentials and revoked admin access cannot issue a login",async()=>{
  await db.exec("reset role");await db.exec("delete from public.ecc_web_device_pins");
  await service();await setup();
  await db.exec("reset role");await db.exec("update public.ecc_web_device_pins set expires_at=now()-interval '1 second'");
  await service();assert.equal(await claim(),null);assert.equal(await available(),false);
  await setup(admin,device,correct,device);
  await db.exec("reset role");await db.query("update public.ecc_web_staff set active=false where user_id=$1",[admin]);
  await service();assert.equal(await claim(),null);assert.equal(await available(),false);
});
test("removing all quick logins invalidates saved browser credentials",async()=>{
  await service();await db.query("select public.ecc_web_remove_pins($1)",[admin]);
  assert.equal(await claim(),null);assert.equal(await available(),false);
});
test("one account PIN works on multiple password-approved browsers", async () => {
  await db.exec("reset role; update public.ecc_web_staff set active = true");
  await db.exec(await readFile(new URL("../supabase/migrations/202612020002_account_pins.sql", import.meta.url), "utf8"));
  const secondDevice = deviceDigest(newDeviceSecret());
  const unapproved = deviceDigest(newDeviceSecret());
  const accountDigest = accountPinDigest("001234", pepper);
  const claimBrowser = async (browser, digest = accountDigest, legacy = wrong) =>
    (await db.query("select public.ecc_web_claim_browser_pin($1, $2, $3) as id", [browser, legacy, digest])).rows[0].id;
  const approve = async (identity, browser) =>
    (await db.query("select public.ecc_web_approve_pin_browser($1, $2, null) as approved", [identity, browser])).rows[0].approved;

  await db.exec("set role authenticated");
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [admin]);
  assert.deepEqual((await db.query("select role, active from public.ecc_web_staff where user_id = $1", [admin])).rows, [{ role: "admin", active: true }]);
  await assert.rejects(db.query("select account_pin_hash from public.ecc_web_staff"), /permission denied/);
  await assert.rejects(approve(admin, secondDevice), /permission denied/);
  await assert.rejects(claimBrowser(device), /permission denied/);

  await service();
  assert.equal(await approve(admin, secondDevice), false);
  assert.equal(await approve(moderator, secondDevice), false);
  await setup();
  assert.equal(await claimBrowser(device, accountDigest, correct), admin);
  await db.query("select public.ecc_web_set_account_pin($1, $2, $3)", [admin, device, accountDigest]);
  assert.equal(await claim(), null);
  assert.equal(await claimBrowser(unapproved), null);
  assert.equal(await approve(admin, secondDevice), true);
  assert.equal(await claimBrowser(device), admin);
  assert.equal(await claimBrowser(secondDevice), admin);
  for (let attempt = 0; attempt < 5; attempt++) {
    assert.equal(await claimBrowser(device, accountPinDigest("111111", pepper)), null);
  }
  assert.equal(await claimBrowser(device), null);
  assert.equal(await claimBrowser(secondDevice), admin);
  await db.query("select public.ecc_web_remove_pins($1)", [admin]);
  assert.equal(await claimBrowser(secondDevice), null);
  assert.equal(await approve(admin, unapproved), false);
});
after(async()=>{await db.close();});
