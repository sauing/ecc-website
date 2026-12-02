begin;

alter table public.ecc_web_staff add column account_pin_hash text
  check (account_pin_hash ~ '^[0-9a-f]{64}$');
revoke select on public.ecc_web_staff from authenticated;
grant select (user_id, role, active) on public.ecc_web_staff to authenticated;

-- A null device PIN hash means this approved browser uses the account PIN.
alter table public.ecc_web_device_pins alter column pin_hash drop not null;

create function public.ecc_web_set_account_pin(owner_id uuid, device_digest text, account_digest text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if account_digest is null or account_digest !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid account PIN digest';
  end if;
  update public.ecc_web_staff
    set account_pin_hash = encode(sha256(convert_to(owner_id::text || ':' || account_digest, 'UTF8')), 'hex')
    where user_id = owner_id and active and role = 'admin';
  if not found then raise exception 'Administrator required'; end if;
  delete from public.ecc_web_device_pins where user_id = owner_id;
  insert into public.ecc_web_device_pins (device_hash, user_id)
    values (device_digest, owner_id);
end;
$$;

create function public.ecc_web_approve_pin_browser(owner_id uuid, device_digest text, previous_device text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.ecc_web_staff
    where user_id = owner_id and active and role = 'admin' and account_pin_hash is not null for share;
  if not found then return false; end if;
  delete from public.ecc_web_device_pins
    where user_id = owner_id and (expires_at <= now() or device_hash = previous_device);
  insert into public.ecc_web_device_pins (device_hash, user_id)
    values (device_digest, owner_id);
  return true;
end;
$$;

create function public.ecc_web_claim_browser_pin(device_digest text, device_pin_digest text, account_digest text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid;
  stored_account_hash text;
  credential public.ecc_web_device_pins;
  stored_hash text;
  candidate_hash text;
begin
  select user_id into owner_id from public.ecc_web_device_pins where device_hash = device_digest;
  if not found then return null; end if;
  select account_pin_hash into stored_account_hash
    from public.ecc_web_staff where user_id = owner_id and active and role = 'admin' for share;
  if not found then return null; end if;
  select * into credential from public.ecc_web_device_pins
    where device_hash = device_digest and user_id = owner_id for update;
  if not found or credential.expires_at <= now() or credential.failed_attempts >= 5 then return null; end if;

  stored_hash := coalesce(credential.pin_hash, stored_account_hash);
  candidate_hash := case when credential.pin_hash is not null then device_pin_digest
    else encode(sha256(convert_to(owner_id::text || ':' || account_digest, 'UTF8')), 'hex') end;
  if stored_hash is null then return null; end if;
  if candidate_hash is null then return null; end if;
  if stored_hash is distinct from candidate_hash then
    update public.ecc_web_device_pins set failed_attempts = failed_attempts + 1 where device_hash = device_digest;
    return null;
  end if;
  update public.ecc_web_device_pins set failed_attempts = 0 where device_hash = device_digest;
  return owner_id;
end;
$$;

-- Older deployments can still use legacy devices, but cannot claim a browser
-- that requires an account PIN digest.
create or replace function public.ecc_web_claim_pin(device_digest text, pin_digest text)
returns uuid language sql security definer set search_path = '' as $$
  select public.ecc_web_claim_browser_pin(device_digest, pin_digest, null);
$$;

create or replace function public.ecc_web_remove_pins(owner_id uuid)
returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.ecc_web_staff set account_pin_hash = null where user_id = owner_id;
  delete from public.ecc_web_device_pins where user_id = owner_id;
end;
$$;

revoke all on function public.ecc_web_set_account_pin(uuid,text,text),
  public.ecc_web_approve_pin_browser(uuid,text,text), public.ecc_web_claim_browser_pin(text,text,text)
  from public, anon, authenticated;
grant execute on function public.ecc_web_set_account_pin(uuid,text,text),
  public.ecc_web_approve_pin_browser(uuid,text,text), public.ecc_web_claim_browser_pin(text,text,text)
  to service_role;

commit;
