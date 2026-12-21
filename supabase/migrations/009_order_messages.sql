-- In-platform messaging between buyer and merchant, per order

create table if not exists public.order_messages (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  store_slug text not null,
  sender text not null check (sender in ('buyer', 'merchant')),
  body text not null,
  created_at timestamptz not null default now()
);

create index if not exists order_messages_order_idx on public.order_messages (order_id, created_at);

alter table public.order_messages enable row level security;

drop policy if exists "admins read order messages" on public.order_messages;
create policy "admins read order messages" on public.order_messages
  for select using (public.is_admin());

drop policy if exists "merchants read store messages" on public.order_messages;
create policy "merchants read store messages" on public.order_messages
  for select using (
    exists (select 1 from public.stores s where s.slug = order_messages.store_slug and s.owner_id = auth.uid())
  );

drop policy if exists "merchants send store messages" on public.order_messages;
create policy "merchants send store messages" on public.order_messages
  for insert to authenticated with check (
    sender = 'merchant'
    and exists (select 1 from public.stores s where s.slug = order_messages.store_slug and s.owner_id = auth.uid())
  );

drop policy if exists "buyers read own order messages" on public.order_messages;
create policy "buyers read own order messages" on public.order_messages
  for select using (
    exists (select 1 from public.orders o where o.id = order_messages.order_id and o.buyer_id = auth.uid())
  );

-- Buyer sends a message (order id + ordering phone)
create or replace function public.send_order_message(
  p_order_id text,
  p_phone text,
  p_body text
)
returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  o public.orders%rowtype;
  msg public.order_messages%rowtype;
begin
  if length(trim(coalesce(p_body, ''))) = 0 then
    return json_build_object('error', 'اكتب رسالتك أولاً.');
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

  insert into public.order_messages (order_id, store_slug, sender, body)
  values (o.id, o.store_slug, 'buyer', left(trim(p_body), 2000))
  returning * into msg;

  return json_build_object('ok', true, 'id', msg.id);
end;
$$;

grant execute on function public.send_order_message(text, text, text) to anon, authenticated;

-- Buyer reads the conversation of their order (order id + phone)
create or replace function public.get_order_messages(p_order_id text, p_phone text)
returns json
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(
    json_agg(
      json_build_object(
        'id', m.id,
        'sender', m.sender,
        'body', m.body,
        'created_at', m.created_at
      )
      order by m.created_at
    ),
    '[]'::json
  )
  from public.order_messages m
  join public.orders o on o.id = m.order_id
  where lower(o.id::text) = lower(trim(coalesce(p_order_id, '')))
    and regexp_replace(coalesce(o.customer_phone, ''), '\D', '', 'g')
        = regexp_replace(coalesce(p_phone, ''), '\D', '', 'g');
$$;

grant execute on function public.get_order_messages(text, text) to anon, authenticated;
