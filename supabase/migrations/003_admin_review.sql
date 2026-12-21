-- Merchant verification documents + admin review + admin access

-- 1) Stores: review/document columns
alter table public.stores
  add column if not exists review_status text not null default 'pending'
    check (review_status in ('pending', 'approved', 'rejected', 'suspended')),
  add column if not exists document_type text
    check (document_type in ('commercial_register', 'artisan_card', 'auto_entrepreneur')),
  add column if not exists document_url text,
  add column if not exists document_uploaded_at timestamptz,
  add column if not exists review_note text,
  add column if not exists reviewed_at timestamptz;

-- Legacy stores (created before review existed) start approved; new ones default to 'pending'.
update public.stores
set review_status = 'approved', reviewed_at = now()
where review_status = 'pending' and reviewed_at is null and document_uploaded_at is null;

-- 2) Admins table
create table if not exists public.admins (
  email text primary key,
  created_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.admins a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

alter table public.admins enable row level security;
drop policy if exists "admins select self" on public.admins;
create policy "admins select self" on public.admins
  for select using (public.is_admin());

-- 3) Admin policies on stores
drop policy if exists "admins select stores" on public.stores;
create policy "admins select stores" on public.stores
  for select using (public.is_admin());
drop policy if exists "admins update stores" on public.stores;
create policy "admins update stores" on public.stores
  for update using (public.is_admin());

-- 4) Storage bucket for merchant documents (public read so admin can open them)
insert into storage.buckets (id, name, public)
values ('store-documents', 'store-documents', true)
on conflict (id) do nothing;

drop policy if exists "authenticated upload store documents" on storage.objects;
create policy "authenticated upload store documents" on storage.objects
  for insert to authenticated with check (bucket_id = 'store-documents');

drop policy if exists "public read store documents" on storage.objects;
create policy "public read store documents" on storage.objects
  for select using (bucket_id = 'store-documents');

-- 5) Make yourself admin (replace with your login email):
-- insert into public.admins (email) values ('you@example.com') on conflict do nothing;
