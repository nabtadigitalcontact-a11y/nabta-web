-- Platform commission per store + payouts (transfers to merchants)

alter table public.stores
  add column if not exists commission_rate numeric(5,2) not null default 10
    check (commission_rate >= 0 and commission_rate <= 100);

create table if not exists public.payouts (
  id uuid primary key default gen_random_uuid(),
  store_slug text not null,
  amount numeric not null check (amount > 0),
  note text,
  paid_at timestamptz not null default now()
);

create index if not exists payouts_store_slug_idx on public.payouts (store_slug);

alter table public.payouts enable row level security;

drop policy if exists "admins manage payouts" on public.payouts;
create policy "admins manage payouts" on public.payouts
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "owners read payouts" on public.payouts;
create policy "owners read payouts" on public.payouts
  for select using (
    exists (
      select 1 from public.stores s
      where s.slug = payouts.store_slug and s.owner_id = auth.uid()
    )
  );
