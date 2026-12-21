-- Featured products (merchant promotion)

alter table public.products
  add column if not exists featured boolean not null default false,
  add column if not exists featured_until timestamptz;

create index if not exists products_featured_idx on public.products (featured) where featured = true;
