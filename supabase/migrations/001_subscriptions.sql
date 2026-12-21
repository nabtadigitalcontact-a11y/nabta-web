-- Merchant subscriptions (monthly / yearly)
alter table public.stores
  add column if not exists subscription_plan text
    check (subscription_plan in ('monthly', 'yearly')),
  add column if not exists subscription_started_at timestamptz,
  add column if not exists subscription_expires_at timestamptz;
