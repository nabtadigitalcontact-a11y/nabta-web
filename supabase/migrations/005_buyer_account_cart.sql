-- Buyer accounts (profiles + linking orders to the buyer who placed them)

create table if not exists public.buyer_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  created_at timestamptz not null default now()
);

alter table public.buyer_profiles enable row level security;

drop policy if exists "buyers manage own profile" on public.buyer_profiles;
create policy "buyers manage own profile" on public.buyer_profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

alter table public.orders
  add column if not exists buyer_id uuid;

create index if not exists orders_buyer_id_idx on public.orders (buyer_id);

-- Buyers can read the orders attached to their account
drop policy if exists "buyers read own orders" on public.orders;
create policy "buyers read own orders" on public.orders
  for select using (auth.uid() = buyer_id);

-- A logged-in buyer may attach themselves to an order that has no buyer yet
drop policy if exists "buyers claim own orders" on public.orders;
create policy "buyers claim own orders" on public.orders
  for update using (buyer_id is null) with check (buyer_id = auth.uid());
