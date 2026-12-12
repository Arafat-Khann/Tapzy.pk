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
