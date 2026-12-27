-- The primary key already covers device_digest lookups. Owner-based PIN
-- rotation/revocation and the staff FK cascade need a separate leading index.
-- Do not change credentials, PIN lockout behavior, permissions or policies.
create index if not exists ecc_web_device_pins_user_id_idx
  on public.ecc_web_device_pins (user_id);
