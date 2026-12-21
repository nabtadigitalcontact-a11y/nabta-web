-- Order status history + guest tracking function (order id + phone)

create table if not exists public.order_events (
  id bigserial primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  status text not null,
  created_at timestamptz not null default now()
);

create index if not exists order_events_order_id_idx on public.order_events (order_id);
alter table public.order_events enable row level security;

drop policy if exists "buyers read own order events" on public.order_events;
create policy "buyers read own order events" on public.order_events
  for select using (
    exists (select 1 from public.orders o where o.id = order_events.order_id and o.buyer_id = auth.uid())
  );

create or replace function public.log_order_event()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    insert into public.order_events (order_id, status) values (new.id, new.status);
  elsif new.status is distinct from old.status then
    insert into public.order_events (order_id, status) values (new.id, new.status);
  end if;
  return new;
end;
$$;

drop trigger if exists orders_log_event on public.orders;
create trigger orders_log_event
after insert or update of status on public.orders
for each row execute function public.log_order_event();

-- Backfill an initial event for existing orders
insert into public.order_events (order_id, status, created_at)
select o.id, o.status, o.created_at
from public.orders o
where not exists (select 1 from public.order_events e where e.order_id = o.id);

-- Public tracking by order id + phone (returns limited fields only)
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
      'size', o.size, 'color', o.color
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
