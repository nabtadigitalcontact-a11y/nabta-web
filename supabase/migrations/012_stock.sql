-- Product stock management with low-stock threshold

alter table public.products
  add column if not exists stock integer
    check (stock is null or stock >= 0),
  add column if not exists low_stock_threshold integer not null default 3
    check (low_stock_threshold >= 0);

create index if not exists products_low_stock_idx on public.products (store_slug)
  where stock is not null;

-- Decrease stock for the product of an order after the order is created
create or replace function public.reserve_stock(
  p_order_id text,
  p_phone text,
  p_product_id uuid
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  o public.orders%rowtype;
  p public.products%rowtype;
  new_stock integer;
begin
  select * into o
  from public.orders o
  where lower(o.id::text) = lower(trim(coalesce(p_order_id, '')))
    and regexp_replace(coalesce(o.customer_phone, ''), '\D', '', 'g')
        = regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')
  limit 1;

  if o.id is null then
    return json_build_object('error', 'لم نجد طلباً بهذا الرقم والهاتف.');
  end if;

  select * into p
  from public.products p
  where p.id = p_product_id
    and p.store_slug = o.store_slug
  limit 1;

  if p.id is null then
    return json_build_object('error', 'المنتج غير موجود في متجر الطلب.');
  end if;

  if p.stock is null then
    return json_build_object('ok', true, 'stock', null);
  end if;

  if p.stock < o.quantity then
    return json_build_object('error', 'الكمية المطلوبة غير متوفرة في المخزون.');
  end if;

  update public.products
  set stock = stock - o.quantity
  where id = p.id
  returning stock into new_stock;

  return json_build_object('ok', true, 'stock', new_stock);
end;
$$;

grant execute on function public.reserve_stock(text, text, uuid) to anon, authenticated;
