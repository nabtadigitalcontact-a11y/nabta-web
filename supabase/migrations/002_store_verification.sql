-- Store activation code (email or phone verification)
alter table public.stores
  add column if not exists verified_at timestamptz,
  add column if not exists verification_method text
    check (verification_method in ('email', 'phone'));
