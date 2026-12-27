-- Only run in an isolated staging copy with no ECC website records.
-- All synthetic rows and test roles' changes roll back in the inner block.
do $$
declare
  admin_id uuid:=gen_random_uuid(); member_id uuid:=gen_random_uuid(); mod_id uuid:=gen_random_uuid();
  inactive_id uuid:=gen_random_uuid(); programme_id integer; device text:=repeat('a',64); pin text:=repeat('b',64);
begin
  if exists(select 1 from public.ecc_web_staff) or exists(select 1 from public.ecc_web_profiles)
    or exists(select 1 from public.ecc_web_device_pins) or exists(select 1 from public.ecc_web_programmes) then
    raise exception 'Refusing to run against nonempty ECC website tables';
  end if;
  begin
    insert into public.ecc_web_staff(user_id,role,active) values(admin_id,'admin',true),(mod_id,'moderator',true),(inactive_id,'admin',false);
    insert into public.ecc_web_programmes(title,tag,description,starts_on,ends_on) values('QA programme','QA','Synthetic','2027-01-01','2027-01-02') returning id into programme_id;
    set local role anon;
    if not exists(select 1 from public.ecc_web_programmes where id=programme_id) then raise exception 'Public catalogue unavailable'; end if;
    begin perform 1 from public.ecc_web_profiles; raise exception 'Anonymous profile access'; exception when insufficient_privilege then null; end;
    begin perform public.ecc_web_claim_pin(device,pin); raise exception 'Anonymous PIN access'; exception when insufficient_privilege then null; end;
    reset role;
    set local role authenticated;
    perform set_config('request.jwt.claim.sub',member_id::text,true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',member_id,'email','qa-member@example.com','role','authenticated')::text,true);
    insert into public.ecc_web_profiles(user_id,full_name,email,address,phone) values(member_id,'QA member','qa-member@example.com','Synthetic street 12','+31612345678');
    update public.ecc_web_profiles set phone='+31612345679' where user_id=member_id;
    if (select count(*) from public.ecc_web_profiles)<>1 then raise exception 'Cannot read own profile'; end if;
    begin update public.ecc_web_profiles set email='forged@example.com'; raise exception 'Forged email accepted'; exception when insufficient_privilege then null; end;
    begin insert into public.ecc_web_programmes(title,tag,description,starts_on,ends_on) values('Unauthorized','QA','Synthetic','2027-01-01','2027-01-02'); raise exception 'Member catalogue write accepted'; exception when insufficient_privilege then null; end;
    perform set_config('request.jwt.claim.sub',admin_id::text,true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',admin_id,'email','qa-admin@example.com','role','authenticated')::text,true);
    if exists(select 1 from public.ecc_web_profiles where user_id=member_id) or (select count(*) from public.ecc_web_staff)<>1 then raise exception 'Cross-account read or staff access incorrect'; end if;
    insert into public.ecc_web_programmes(title,tag,description,starts_on,ends_on) values('QA admin programme','QA','Synthetic','2027-01-01','2027-01-02') returning id into programme_id;
    delete from public.ecc_web_programmes where id=programme_id;
    if found is false then raise exception 'Admin cannot delete programme'; end if;
    perform set_config('request.jwt.claim.sub',mod_id::text,true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',mod_id,'email','qa-mod@example.com','role','authenticated')::text,true);
    if (select count(*) from public.ecc_web_staff)<>1 then raise exception 'Moderator cannot see own role'; end if;
    begin insert into public.ecc_web_programmes(title,tag,description,starts_on,ends_on) values('Unauthorized','QA','Synthetic','2027-01-01','2027-01-02'); raise exception 'Moderator catalogue write accepted'; exception when insufficient_privilege then null; end;
    perform set_config('request.jwt.claim.sub',inactive_id::text,true);
    perform set_config('request.jwt.claims',jsonb_build_object('sub',inactive_id,'email','qa-inactive@example.com','role','authenticated')::text,true);
    if exists(select 1 from public.ecc_web_staff) then raise exception 'Disabled admin still active'; end if;
    begin perform public.ecc_web_set_pin(admin_id,device,pin); raise exception 'Browser PIN enrollment accepted'; exception when insufficient_privilege then null; end;
    reset role;
    set local role service_role;
    perform public.ecc_web_set_pin(admin_id,device,pin);
    if not public.ecc_web_pin_available(device) or public.ecc_web_claim_pin(device,pin) is distinct from admin_id then raise exception 'Server PIN flow failed'; end if;
    perform public.ecc_web_remove_pins(admin_id);
    if public.ecc_web_pin_available(device) then raise exception 'PIN revocation failed'; end if;
    reset role;
    raise exception using errcode='ZX004',message='Rollback synthetic fixtures';
  exception when sqlstate 'ZX004' then null;
  end;
end;
$$;
select 'PASS: public catalogue, own profile, verified email, admin/moderator/inactive roles, service-only PIN; fixtures rolled back' as result;
