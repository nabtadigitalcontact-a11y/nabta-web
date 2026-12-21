-- Return requests and disputes (with photos) raised by buyers on delivered orders

create table if not exists public.order_issues (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  store_slug text not null,
  product_name text,
  kind text not null check (kind in ('return', 'dispute')),
  reason text not null,
  description text,
  images text[] not null default '{}',
  status text not null default 'open' check (status in ('open', 'approved', 'rejected', 'resolved')),
  resolution_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists order_issues_store_idx on public.order_issues (store_slug, created_at desc);
create index if not exists order_issues_order_idx on public.order_issues (order_id);

alter table public.order_issues enable row level security;

drop policy if exists "admins manage issues" on public.order_issues;
create policy "admins manage issues" on public.order_issues
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "merchants read store issues" on public.order_issues;
create policy "merchants read store issues" on public.order_issues
  for select using (
    exists (select 1 from public.stores s where s.slug = order_issues.store_slug and s.owner_id = auth.uid())
  );

drop policy if exists "buyers read own issues" on public.order_issues;
create policy "buyers read own issues" on public.order_issues
  for select using (
    exists (select 1 from public.orders o where o.id = order_issues.order_id and o.buyer_id = auth.uid())
  );

-- Storage bucket for issue photos
insert into storage.buckets (id, name, public)
values ('issue-images', 'issue-images', true)
on conflict (id) do nothing;

drop policy if exists "issue images upload" on storage.objects;
create policy "issue images upload" on storage.objects
  for insert to anon, authenticated with check (bucket_id = 'issue-images');

drop policy if exists "issue images read" on storage.objects;
create policy "issue images read" on storage.objects
  for select using (bucket_id = 'issue-images');

-- Buyer opens a return / dispute (order id + ordering phone)
create or replace function public.submit_issue(
  p_order_id text,
  p_phone text,
  p_kind text,
  p_reason text,
  p_description text,
  p_images text[]
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  o public.orders%rowtype;
  new_issue public.order_issues%rowtype;
begin
  if p_kind not in ('return', 'dispute') then
    return json_build_object('error', 'نوع الطلب غير صحيح.');
  end if;
  if coalesce(trim(p_reason), '') = '' then
    return json_build_object('error', 'اختر سبب الطلب.');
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
    return json_build_object('error', 'طلب الإرجاع أو النزاع متاح بعد استلام الطلب فقط.');
  end if;
  if exists (
    select 1 from public.order_issues i
    where i.order_id = o.id and i.status in ('open', 'approved')
  ) then
    return json_build_object('error', 'يوجد طلب إرجاع أو نزاع جارٍ لهذا الطلب.');
  end if;

  insert into public.order_issues (order_id, store_slug, product_name, kind, reason, description, images)
  values (
    o.id, o.store_slug, o.product_name, p_kind,
    trim(p_reason),
    nullif(trim(coalesce(p_description, '')), ''),
    coalesce(p_images, '{}'::text[])
  )
  returning * into new_issue;

  return json_build_object('ok', true, 'issue_id', new_issue.id, 'status', new_issue.status);
end;
$$;

grant execute on function public.submit_issue(text, text, text, text, text, text[]) to anon, authenticated;

-- Buyer reads the latest issue for their order (order id + phone)
create or replace function public.get_order_issue(p_order_id text, p_phone text)
returns json
language sql
stable
security definer
set search_path = public
as $$
  select json_build_object(
    'id', i.id, 'kind', i.kind, 'reason', i.reason, 'status', i.status,
    'resolution_note', i.resolution_note, 'created_at', i.created_at
  )
  from public.order_issues i
  join public.orders o on o.id = i.order_id
  where lower(o.id::text) = lower(trim(coalesce(p_order_id, '')))
    and regexp_replace(coalesce(o.customer_phone, ''), '\D', '', 'g')
        = regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')
  order by i.created_at desc
  limit 1;
$$;

grant execute on function public.get_order_issue(text, text) to anon, authenticated;
