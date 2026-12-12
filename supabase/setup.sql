-- Paste this whole file into the Supabase SQL Editor and press Run.
-- It holds every file in the migrations folder, in order. Running it again is safe and keeps existing orders.

create extension if not exists pgcrypto;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique default ('TPZ-' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8))),
  customer_name text not null check (char_length(customer_name) between 1 and 120),
  phone text not null check (char_length(phone) between 10 and 20),
  city text not null check (char_length(city) between 1 and 80),
  complete_address text not null check (char_length(complete_address) between 1 and 500),
  business_name text check (business_name is null or char_length(business_name) <= 120),
  package text not null check (package in ('single_card', 'business_duo', 'business_trio', 'linkedin_card', 'instagram_card')),
  quantity integer not null check (quantity in (1, 2, 3)),
  google_review_url text check (google_review_url is null or char_length(google_review_url) between 12 and 500),
  payment_method text not null check (payment_method in ('cod', 'bank_transfer')),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'pending_verification', 'paid', 'failed')),
  order_status text not null default 'pending' check (order_status in ('pending', 'confirmed', 'processing', 'shipped', 'completed', 'cancelled')),
  total_amount integer not null check (total_amount > 0),
  customer_notes text check (customer_notes is null or char_length(customer_notes) <= 500),
  confirmation_token text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.orders add column if not exists confirmation_token text;

create index if not exists orders_created_at_idx on public.orders (created_at desc);
create index if not exists orders_status_idx on public.orders (order_status, payment_status);
create unique index if not exists orders_confirmation_token_idx on public.orders (confirmation_token);

alter table public.orders enable row level security;
revoke all on public.orders from anon, authenticated;

create or replace function public.set_orders_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists orders_updated_at on public.orders;
create trigger orders_updated_at before update on public.orders
for each row execute function public.set_orders_updated_at();

alter table public.orders drop constraint if exists orders_package_check;
alter table public.orders add constraint orders_package_check check (package in ('single_card', 'business_duo', 'business_trio', 'linkedin_card', 'instagram_card'));

alter table public.orders drop constraint if exists orders_quantity_check;
alter table public.orders add constraint orders_quantity_check check (quantity in (1, 2, 3));

alter table public.orders alter column google_review_url drop not null;

-- Orders can now hold several products, a delivery fee and setup links.
-- Safe to run more than once. Existing orders are kept as they are.
alter table public.orders
  add column if not exists items jsonb,
  add column if not exists setup jsonb,
  add column if not exists subtotal integer,
  add column if not exists delivery_fee integer,
  add column if not exists idempotency_key uuid;

-- New orders use "items" in place of these two.
alter table public.orders alter column package drop not null;
alter table public.orders alter column quantity drop not null;

-- Stops a double tap or a retry on a slow connection from creating two orders.
create unique index if not exists orders_idempotency_key_idx on public.orders (idempotency_key);

-- New Supabase projects no longer open new tables to the API by themselves.
-- Only the website's server, which holds the secret key, gets access. Visitors get none.
grant usage on schema public to service_role;
grant select, insert, update on public.orders to service_role;

notify pgrst, 'reload schema';
