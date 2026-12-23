-- Delivery company connection per store + parcel tracking on orders

create table if not exists public.store_delivery (
  store_slug text primary key,
  provider text not null default 'yalidine'
    check (provider in ('yalidine', 'zrexpress', 'zrexpressnew', 'maystro', 'noest', 'manual')),
  credentials jsonb not null default '{}'::jsonb,
  from_wilaya int,
  enabled boolean not null default true,
  updated_at timestamptz not null default now()
);

alter table public.store_delivery enable row level security;

drop policy if exists "owners manage store delivery" on public.store_delivery;
create policy "owners manage store delivery" on public.store_delivery
  for all using (
    exists (select 1 from public.stores s where s.slug = store_delivery.store_slug and s.owner_id = auth.uid())
  ) with check (
    exists (select 1 from public.stores s where s.slug = store_delivery.store_slug and s.owner_id = auth.uid())
  );

drop policy if exists "admins read store delivery" on public.store_delivery;
create policy "admins read store delivery" on public.store_delivery
  for select using (public.is_admin());

-- Parcel info attached to an order
alter table public.orders
  add column if not exists delivery_company text,
  add column if not exists tracking_number text,
  add column if not exists delivery_status text,
  add column if not exists delivery_label_url text,
  add column if not exists shipped_at timestamptz;

create index if not exists orders_tracking_idx on public.orders (tracking_number)
  where tracking_number is not null;

-- Public tracking (order id + phone) now also returns the courier info
create or replace function public.track_order(p_order_id text, p_phone text)
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'order', json_build_object(
      'id', o.id, 'store_slug', o.store_slug, 'product_name', o.product_name,
      'quantity', o.quantity, 'unit_price', o.unit_price, 'total', o.total,
      'status', o.status, 'created_at', o.created_at, 'wilaya', o.wilaya,
      'commune', o.commune, 'delivery_type', o.delivery_type,
      'size', o.size, 'color', o.color,
      'delivery_company', o.delivery_company,
      'tracking_number', o.tracking_number,
      'delivery_status', o.delivery_status
    ),
    'events', coalesce((
      select json_agg(json_build_object('status', e.status, 'created_at', e.created_at) order by e.created_at)
      from public.order_events e
      where e.order_id = o.id
    ), '[]'::json)
  )
  from public.orders o
  where lower(o.id::text) = lower(trim(coalesce(p_order_id, '')))
    and regexp_replace(coalesce(o.customer_phone, ''), '\D', '', 'g')
        = regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')
  limit 1;
$$;

grant execute on function public.track_order(text, text) to anon, authenticated;
