-- Buyer reviews: one review per delivered order (verified purchase only)

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete cascade,
  store_slug text not null,
  product_name text not null,
  rating int not null check (rating between 1 and 5),
  comment text,
  reviewer_name text,
  created_at timestamptz not null default now()
);

create index if not exists reviews_product_idx on public.reviews (store_slug, product_name);

alter table public.reviews enable row level security;

-- Anyone can read reviews (they are shown on public product pages)
drop policy if exists "reviews public read" on public.reviews;
create policy "reviews public read" on public.reviews for select using (true);

-- Only admins can delete reviews (moderation)
drop policy if exists "admins manage reviews" on public.reviews;
create policy "admins manage reviews" on public.reviews for all using (public.is_admin()) with check (public.is_admin());

-- Submit a review from the order tracking page (order id + the phone used to order)
create or replace function public.submit_review(
  p_order_id text,
  p_phone text,
  p_rating int,
  p_comment text
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  o public.orders%rowtype;
  new_review public.reviews%rowtype;
begin
  if p_rating is null or p_rating < 1 or p_rating > 5 then
    return json_build_object('error', 'التقييم يجب أن يكون من 1 إلى 5.');
  end if;

  select * into o
  from public.orders o
  where lower(o.id::text) = lower(trim(coalesce(p_order_id, '')))
    and regexp_replace(coalesce(o.customer_phone, ''), '\D', '', 'g')
        = regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')
  limit 1;

  if o.id is null then
    return json_build_object('error', 'لم نجد طلباً بهذا الرقم والهاتف.');
  end if;

  if o.status <> 'delivered' then
    return json_build_object('error', 'التقييم متاح بعد استلام الطلب فقط.');
  end if;

  if exists (select 1 from public.reviews r where r.order_id = o.id) then
    return json_build_object('error', 'سبق تقييم هذا الطلب.');
  end if;

  insert into public.reviews (order_id, store_slug, product_name, rating, comment, reviewer_name)
  values (
    o.id,
    o.store_slug,
    o.product_name,
    p_rating,
    nullif(trim(coalesce(p_comment, '')), ''),
    o.customer_name
  )
  returning * into new_review;

  return json_build_object('ok', true, 'review_id', new_review.id);
end;
$$;

grant execute on function public.submit_review(text, text, int, text) to anon, authenticated;
