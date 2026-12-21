-- Store coupons (percent or fixed discount) applied to orders

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  store_slug text not null,
  code text not null,
  discount_type text not null check (discount_type in ('percent', 'fixed')),
  discount_value numeric not null check (discount_value > 0),
  min_total numeric not null default 0,
  usage_limit int,
  used_count int not null default 0,
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  unique (store_slug, code)
);

create index if not exists coupons_store_idx on public.coupons (store_slug);

alter table public.coupons enable row level security;

drop policy if exists "admins manage coupons" on public.coupons;
create policy "admins manage coupons" on public.coupons
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "merchants manage store coupons" on public.coupons;
create policy "merchants manage store coupons" on public.coupons
  for all using (
    exists (select 1 from public.stores s where s.slug = coupons.store_slug and s.owner_id = auth.uid())
  ) with check (
    exists (select 1 from public.stores s where s.slug = coupons.store_slug and s.owner_id = auth.uid())
  );

alter table public.orders
  add column if not exists discount_amount numeric not null default 0,
  add column if not exists coupon_code text;

-- Validate a code against a store and a goods amount (no data written)
create or replace function public.validate_coupon(
  p_store_slug text,
  p_code text,
  p_goods numeric
)
returns json
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  c public.coupons%rowtype;
  d numeric;
begin
  select * into c
  from public.coupons
  where store_slug = p_store_slug
    and lower(code) = lower(trim(coalesce(p_code, '')))
  limit 1;

  if c.id is null then
    return json_build_object('error', 'كود الخصم غير صحيح.');
  end if;
  if not c.active then
    return json_build_object('error', 'كود الخصم غير مفعّل.');
  end if;
  if c.expires_at is not null and c.expires_at < now() then
    return json_build_object('error', 'انتهت صلاحية كود الخصم.');
  end if;
  if c.usage_limit is not null and c.used_count >= c.usage_limit then
    return json_build_object('error', 'انتهى عدد استخدامات كود الخصم.');
  end if;
  if coalesce(p_goods, 0) < coalesce(c.min_total, 0) then
    return json_build_object('error', 'الحد الأدنى لاستعمال الكوبون هو ' || c.min_total || ' دج.');
  end if;

  if c.discount_type = 'percent' then
    d := round(coalesce(p_goods, 0) * c.discount_value / 100.0, 2);
  else
    d := least(c.discount_value, coalesce(p_goods, 0));
  end if;

  return json_build_object(
    'ok', true,
    'code', c.code,
    'discount_type', c.discount_type,
    'discount_value', c.discount_value,
    'discount', d
  );
end;
$$;

grant execute on function public.validate_coupon(text, text, numeric) to anon, authenticated;

-- Apply a coupon to an order (order id + ordering phone)
create or replace function public.apply_coupon(
  p_order_id text,
  p_phone text,
  p_code text
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  o public.orders%rowtype;
  c public.coupons%rowtype;
  goods numeric;
  d numeric;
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
  if o.coupon_code is not null then
    return json_build_object('error', 'سبق تطبيق كوبون على هذا الطلب.');
  end if;

  goods := greatest(0, coalesce(o.total, 0) - coalesce(o.delivery_price, 0));

  select * into c
  from public.coupons
  where store_slug = o.store_slug
    and lower(code) = lower(trim(coalesce(p_code, '')))
  limit 1;

  if c.id is null then
    return json_build_object('error', 'كود الخصم غير صحيح.');
  end if;
  if not c.active then
    return json_build_object('error', 'كود الخصم غير مفعّل.');
  end if;
  if c.expires_at is not null and c.expires_at < now() then
    return json_build_object('error', 'انتهت صلاحية كود الخصم.');
  end if;
  if c.usage_limit is not null and c.used_count >= c.usage_limit then
    return json_build_object('error', 'انتهى عدد استخدامات كود الخصم.');
  end if;
  if goods < coalesce(c.min_total, 0) then
    return json_build_object('error', 'الحد الأدنى لاستعمال الكوبون هو ' || c.min_total || ' دج.');
  end if;

  if c.discount_type = 'percent' then
    d := round(goods * c.discount_value / 100.0, 2);
  else
    d := least(c.discount_value, goods);
  end if;

  update public.orders
  set coupon_code = c.code,
      discount_amount = d,
      total = greatest(0, total - d)
  where id = o.id;

  update public.coupons
  set used_count = used_count + 1
  where id = c.id;

  return json_build_object('ok', true, 'code', c.code, 'discount', d);
end;
$$;

grant execute on function public.apply_coupon(text, text, text) to anon, authenticated;
