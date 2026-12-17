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

-- Apply after 003. No history or email is generated for existing rows.
begin;
create schema if not exists tapzy_private;
revoke all on schema tapzy_private from public, anon, authenticated;

-- Validate writes to commercial fields only. Legacy status changes stay possible.
create or replace function tapzy_private.validate_order()
returns trigger language plpgsql set search_path = '' as $$
declare
  item jsonb;
  seen text[] := '{}';
  amount numeric := 0;
begin
  if new.items is null and new.package is not null and new.quantity is not null
     and new.idempotency_key is null and new.subtotal is null and new.delivery_fee is null then
    return new;
  end if;
  if new.items is null or jsonb_typeof(new.items) <> 'array'
     or jsonb_array_length(new.items) not between 1 and 20
     or new.subtotal is null or new.delivery_fee is null or new.delivery_fee < 0
     or new.subtotal::bigint + new.delivery_fee <> new.total_amount
     or new.idempotency_key is null or nullif(new.confirmation_token, '') is null
     or jsonb_typeof(coalesce(new.setup, '{}'::jsonb)) <> 'object' then
    raise exception 'Invalid storefront order' using errcode = '23514';
  end if;
  for item in select value from jsonb_array_elements(new.items) loop
    if jsonb_typeof(item) <> 'object'
       or jsonb_typeof(item->'sku') is distinct from 'string'
       or length(btrim(item->>'sku')) not between 1 and 40 or (item->>'sku') = any(seen)
       or jsonb_typeof(item->'name') is distinct from 'string' or btrim(item->>'name') = ''
       or jsonb_typeof(item->'pack') is distinct from 'string' or btrim(item->>'pack') = ''
       or jsonb_typeof(item->'qty') is distinct from 'number'
       or jsonb_typeof(item->'price') is distinct from 'number'
       or jsonb_typeof(item->'total') is distinct from 'number'
       or (item->>'qty') !~ '^([1-9]|1[0-9]|20)$'
       or (item->>'price') !~ '^[1-9][0-9]*$'
       or (item->>'total')::numeric <> (item->>'qty')::numeric * (item->>'price')::numeric then
      raise exception 'Invalid order item' using errcode = '23514';
    end if;
    seen := array_append(seen, item->>'sku');
    amount := amount + (item->>'total')::numeric;
  end loop;
  if amount <> new.subtotal then
    raise exception 'Invalid order subtotal' using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists orders_validate on public.orders;
create trigger orders_validate before insert or update of items, subtotal, delivery_fee,
  total_amount, setup, idempotency_key, confirmation_token, package, quantity on public.orders
  for each row execute function tapzy_private.validate_order();

create table if not exists public.order_history (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  changed_at timestamptz not null default clock_timestamp(),
  previous_order_status text,
  previous_payment_status text,
  order_status text not null,
  payment_status text not null
);
create index if not exists order_history_order_idx on public.order_history(order_id, changed_at desc);
alter table public.order_history enable row level security;
revoke all on public.order_history from public, anon, authenticated, service_role;
grant select on public.order_history to service_role;

-- Store references, not copies of the customer's personal information.
create table if not exists tapzy_private.order_alerts (
  order_id uuid primary key references public.orders(id) on delete cascade,
  due_at timestamptz not null default now(),
  attempts integer not null default 0,
  lease uuid,
  sent_at timestamptz,
  uncertain_since timestamptz,
  failed_at timestamptz
);
create index if not exists order_alerts_due_idx on tapzy_private.order_alerts(due_at)
  where sent_at is null and failed_at is null;

create or replace function tapzy_private.record_order()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or old.order_status is distinct from new.order_status
     or old.payment_status is distinct from new.payment_status then
    insert into public.order_history(order_id, previous_order_status, previous_payment_status, order_status, payment_status)
      values (new.id, old.order_status, old.payment_status, new.order_status, new.payment_status);
  end if;
  if tg_op = 'INSERT' and new.items is not null then
    insert into tapzy_private.order_alerts(order_id) values (new.id);
  end if;
  return new;
end;
$$;
drop trigger if exists orders_record on public.orders;
create trigger orders_record after insert or update of order_status, payment_status on public.orders
  for each row execute function tapzy_private.record_order();

-- Reserve a single job. A lost worker can be retried after two minutes.
create or replace function public.claim_order_alert(preferred uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  job tapzy_private.order_alerts;
  result jsonb;
begin
  -- Do not resend an ambiguous delivery beyond the provider's deduplication window.
  update tapzy_private.order_alerts set failed_at = now(), lease = null
    where sent_at is null and failed_at is null and due_at <= now()
      and (attempts >= 6 or uncertain_since < now() - interval '23 hours');
  select a.* into job from tapzy_private.order_alerts a
    where a.sent_at is null and a.failed_at is null and a.due_at <= now()
      and (preferred is null or a.order_id = preferred)
    order by a.due_at limit 1 for update skip locked;
  if not found then return null; end if;

  update tapzy_private.order_alerts set attempts = attempts + 1, lease = gen_random_uuid(),
    due_at = now() + interval '2 minutes', uncertain_since = coalesce(uncertain_since, now())
    where order_id = job.order_id returning * into job;
  select jsonb_build_object('lease', job.lease, 'order', to_jsonb(o) - 'confirmation_token' - 'idempotency_key')
    into result from public.orders o where o.id = job.order_id;
  return result;
end;
$$;

create or replace function public.finish_order_alert(target uuid, reservation uuid, outcome text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if outcome is null or outcome not in ('sent','rejected','unknown') then raise exception 'Invalid outcome'; end if;
  update tapzy_private.order_alerts set
    lease = null,
    sent_at = case when outcome = 'sent' then now() end,
    failed_at = case when outcome <> 'sent' and attempts >= 6 then now() end,
    -- A rejection resolves only this lease. Preserve uncertainty from any earlier attempt.
    uncertain_since = case
      when outcome = 'unknown' then uncertain_since
      when outcome = 'rejected' and uncertain_since < due_at - interval '2 minutes' then uncertain_since
    end,
    due_at = now() + (array[1,5,15,60,240,240])[attempts] * interval '1 minute'
    where order_id = target and lease = reservation and sent_at is null and failed_at is null;
  return found;
end;
$$;

create table if not exists tapzy_private.request_limits (
  bucket text primary key,
  expires_at timestamptz not null,
  hits integer not null
);
create index if not exists request_limits_expiry on tapzy_private.request_limits(expires_at);

create or replace function public.take_request_slot(bucket_key text, max_hits integer, window_seconds integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  used integer;
begin
  delete from tapzy_private.request_limits where expires_at <= now();
  insert into tapzy_private.request_limits as limits(bucket, expires_at, hits)
    values(bucket_key, now() + make_interval(secs => window_seconds), 1)
    on conflict (bucket) do update set hits = least(limits.hits + 1, max_hits + 1)
    returning hits into used;
  return used <= max_hits;
end;
$$;

create or replace function public.order_health()
returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object(
    'ready', has_table_privilege('service_role','public.orders','SELECT')
      and has_table_privilege('service_role','public.orders','INSERT')
      and has_table_privilege('service_role','public.orders','UPDATE')
      and has_table_privilege('service_role','public.order_history','SELECT')
      and (select count(*) = 3 from pg_trigger where tgrelid = 'public.orders'::regclass
        and tgname in ('orders_record','orders_validate','orders_updated_at') and tgenabled in ('O','A'))
      and exists (select 1 from pg_index where indexrelid = to_regclass('public.orders_idempotency_key_idx')
        and indisvalid and indisunique),
    'failed', count(*) filter (where failed_at is not null),
    'overdue', count(*) filter (where failed_at is null and due_at < now() - interval '1 hour')
  ) from tapzy_private.order_alerts where sent_at is null;
$$;

revoke all on function public.claim_order_alert(uuid), public.finish_order_alert(uuid,uuid,text),
  public.take_request_slot(text,integer,integer), public.order_health() from public, anon, authenticated;
grant execute on function public.claim_order_alert(uuid), public.finish_order_alert(uuid,uuid,text),
  public.take_request_slot(text,integer,integer), public.order_health() to service_role;
notify pgrst, 'reload schema';
commit;

-- Apply after 004. Only the server can read customer data through this function.
begin;
create or replace function public.admin_orders(
  search_text text, order_filter text, payment_filter text, method_filter text,
  sort_by text, requested_page integer
) returns jsonb language sql stable security invoker set search_path = '' as $$
  with term as (
    select lower(btrim(left(coalesce(search_text, ''), 100))) as q
  ), search as (
    select q, case when q ~ '^[+()0-9 .-]+$'
      then nullif(regexp_replace(regexp_replace(q, '[^0-9]', '', 'g'), '^(0092|92)0?', '0'), '')
    end as digits from term
  ), totals as (
    select count(*) as all_orders,
      count(*) filter (where order_status = 'pending') as new_orders,
      count(*) filter (where payment_status = 'pending_verification') as verification,
      count(*) filter (where order_status = 'completed') as delivered
    from public.orders
  ), matches as materialized (
    select o.id, o.created_at, o.total_amount from public.orders o cross join search
    where (order_filter is null or o.order_status = order_filter)
      and (payment_filter is null or o.payment_status = payment_filter)
      and (method_filter is null or o.payment_method = method_filter)
      and (q = '' or strpos(lower(o.order_number), q) > 0 or strpos(lower(o.customer_name), q) > 0
        or strpos(lower(o.city), q) > 0 or strpos(lower(o.business_name), q) > 0
        or (digits is not null and strpos(
          regexp_replace(regexp_replace(o.phone, '[^0-9]', '', 'g'), '^(0092|92)0?', '0'), digits
        ) > 0))
  ), bounds as (
    select count(*) as total, 10 as size,
      least(greatest(requested_page, 1), greatest(1, (count(*) + 9) / 10)) as page
    from matches
  ), visible as (
    select * from matches
    order by case when sort_by = 'highest' then total_amount end desc,
      case when sort_by = 'lowest' then total_amount end asc,
      case when sort_by = 'oldest' then created_at end asc,
      created_at desc, id desc
    limit 10 offset (select (page - 1) * size from bounds)
  )
  select jsonb_build_object('counts', to_jsonb(totals), 'page', page, 'size', size, 'total', total,
    'orders', coalesce((
      select jsonb_agg(to_jsonb(row_data) order by
        case when sort_by = 'highest' then v.total_amount end desc,
        case when sort_by = 'lowest' then v.total_amount end asc,
        case when sort_by = 'oldest' then v.created_at end asc,
        v.created_at desc, v.id desc)
      from visible v cross join lateral (
        select o.id, o.order_number, o.customer_name, o.phone, o.city, o.complete_address, o.items,
          o.setup, o.subtotal, o.delivery_fee, o.total_amount, o.payment_method, o.payment_status,
          o.order_status, o.customer_notes, o.created_at, o.updated_at, o.package, o.quantity,
          o.google_review_url, o.business_name, (
            select coalesce(jsonb_agg(h order by h.changed_at desc, h.id desc), '[]'::jsonb)
            from public.order_history h where h.order_id = o.id
          ) as order_history
        from public.orders o where o.id = v.id
      ) row_data
    ), '[]'::jsonb))
  from bounds cross join totals;
$$;
revoke all on function public.admin_orders(text,text,text,text,text,integer) from public, anon, authenticated;
grant execute on function public.admin_orders(text,text,text,text,text,integer) to service_role;
notify pgrst, 'reload schema';
commit;

-- After 005. Old orders remain editable. Never enqueue historical mail.
begin;
alter table public.orders
  add column if not exists email text,
  add column if not exists discount_amount integer not null default 0,
  add column if not exists coupon_code text,
  -- Input only, cleared by the BEFORE trigger and never retained on an order.
  add column if not exists coupon_proof uuid;
create unique index if not exists orders_coupon_once on public.orders(coupon_code) where coupon_code is not null;

create table if not exists tapzy_private.customer_mail (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  kind text not null check(kind in ('confirmation','offer')),
  code text unique,
  due_at timestamptz not null,
  sent_at timestamptz,
  failed_at timestamptz,
  uncertain_since timestamptz,
  attempts integer not null default 0,
  lease uuid,
  redeemed_at timestamptz,
  redeemed_order uuid references public.orders(id) on delete set null,
  pin_digest text,
  pin_at timestamptz,
  pin_attempts integer not null default 0,
  proof uuid,
  proof_until timestamptz,
  unique(order_id,kind)
);
-- For an offer, the queue row is also the record of the customer's explicit request.
alter table tapzy_private.customer_mail add column if not exists requested_at timestamptz;
create index if not exists customer_mail_due on tapzy_private.customer_mail(due_at)
  where sent_at is null and failed_at is null;
create table if not exists tapzy_private.offer_opt_out (
  email text primary key,
  stopped_at timestamptz not null default now()
);
revoke all on tapzy_private.customer_mail, tapzy_private.offer_opt_out from public, anon, authenticated;

create or replace function tapzy_private.check_reward()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if (old.email, old.phone, old.coupon_code, old.discount_amount)
       is distinct from (new.email, new.phone, new.coupon_code, new.discount_amount)
       or new.coupon_proof is not null then
      raise exception 'Cannot change order identity or discount' using errcode = '23514';
    end if;
    return new;
  end if;
  if new.items is not null and (new.email is null or char_length(new.email) > 254
      or new.email <> lower(btrim(new.email)) or new.email !~ '^[^@[:space:]]+@[^@[:space:]]+[.][^@[:space:]]+$') then
    raise exception 'Order email required' using errcode = '23514';
  end if;
  if new.coupon_code is null and new.discount_amount = 0 and new.coupon_proof is null then return new; end if;
  if new.items is null or new.discount_amount <> round(new.subtotal * 0.15) or new.discount_amount <= 0 then
    raise exception 'Invalid discount' using errcode = 'PZ015';
  end if;
  -- Lock the reward until the order commits. An ignored duplicate insert never consumes a code.
  perform 1 from tapzy_private.customer_mail m join public.orders o on o.id=m.order_id
    where m.kind='offer' and m.code=new.coupon_code and m.redeemed_at is null
      and m.sent_at > now() - interval '72 hours' and m.proof=new.coupon_proof and m.proof_until > now()
      and o.email=new.email and o.phone=new.phone and o.order_status='completed' and o.payment_status='paid'
    for update of m for share of o;
  if not found then raise exception 'Coupon unavailable' using errcode = 'PZ015'; end if;
  new.coupon_proof := null;
  return new;
end;
$$;
drop trigger if exists orders_check_reward on public.orders;
create trigger orders_check_reward before insert or update of email,phone,coupon_code,discount_amount,coupon_proof
  on public.orders for each row execute function tapzy_private.check_reward();

create or replace function tapzy_private.queue_customer_mail()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.coupon_code is not null then
    update tapzy_private.customer_mail set redeemed_at=now(), redeemed_order=new.id, proof=null, pin_digest=null
      where code=new.coupon_code and redeemed_at is null;
    if not found then raise exception 'Coupon unavailable' using errcode = 'PZ015'; end if;
  end if;
  if new.items is null then return new; end if;
  insert into tapzy_private.customer_mail(order_id,kind,due_at) values (new.id,'confirmation',now());
  return new;
end;
$$;
drop trigger if exists orders_customer_mail on public.orders;
create trigger orders_customer_mail after insert on public.orders for each row execute function tapzy_private.queue_customer_mail();

-- Match the lifetime of the receipt cookie. Viewing a receipt never requests an offer.
create or replace function tapzy_private.can_request_offer(o public.orders)
returns boolean language sql stable set search_path = '' as $$
  select o.email is not null and o.items is not null and o.created_at > now()-interval '7 days'
    and o.order_status <> 'cancelled' and o.payment_status <> 'failed'
    and not exists(select 1 from tapzy_private.offer_opt_out x where x.email=o.email);
$$;
revoke all on function tapzy_private.can_request_offer(public.orders) from public,anon,authenticated;

create or replace function public.order_receipt(receipt_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  select (to_jsonb(o) - 'confirmation_token' - 'idempotency_key' - 'coupon_code' - 'coupon_proof')
    || jsonb_build_object('offer_status', case
      when not tapzy_private.can_request_offer(o) then null
      when m.id is null then 'available' else 'requested' end)
  from public.orders o left join tapzy_private.customer_mail m on m.order_id=o.id and m.kind='offer'
  where o.confirmation_token=receipt_token;
$$;

-- A different order in a second tab may have replaced the cookie. Require both identifiers.
create or replace function public.request_order_offer(receipt_token text, expected_number text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  purchase public.orders;
begin
  select * into purchase from public.orders
    where confirmation_token=receipt_token and order_number=expected_number for share;
  if not found or not tapzy_private.can_request_offer(purchase) then return false; end if;
  insert into tapzy_private.customer_mail(order_id,kind,requested_at,due_at,code)
    values(purchase.id,'offer',now(),purchase.created_at+interval '240 hours',
      'TAPZY-'||upper(left(replace(gen_random_uuid()::text,'-',''),16)))
    on conflict(order_id,kind) do nothing;
  return true;
end;
$$;
revoke all on function public.order_receipt(text),public.request_order_offer(text,text) from public,anon,authenticated;
grant execute on function public.order_receipt(text),public.request_order_offer(text,text) to service_role;

-- A fresh PIN invalidates older codes. The raw PIN never enters PostgreSQL.
create or replace function public.coupon_challenge(voucher text, recipient text, mobile text, digest_value text, verify_pin boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  job tapzy_private.customer_mail;
  ticket uuid;
begin
  if digest_value is null or digest_value !~ '^[a-f0-9]{64}$' then return null; end if;
  select m.* into job from tapzy_private.customer_mail m join public.orders o on o.id=m.order_id
    where m.kind='offer' and m.code=voucher and m.redeemed_at is null and m.sent_at > now()-interval '72 hours'
      and o.email=recipient and o.phone=mobile and o.order_status='completed' and o.payment_status='paid'
    for update of m;
  if not found then return null; end if;
  if not verify_pin then
    if job.pin_at > now()-interval '60 seconds' then return null; end if;
    update tapzy_private.customer_mail set pin_digest=digest_value, pin_at=now(), pin_attempts=0,
      proof=null,proof_until=null where id=job.id;
    return jsonb_build_object('requested',true);
  end if;
  if job.pin_digest is null or job.pin_attempts >= 5 or job.pin_at <= now()-interval '10 minutes' then return null; end if;
  if job.pin_digest <> digest_value then
    update tapzy_private.customer_mail set pin_attempts=pin_attempts+1 where id=job.id;
    return null;
  end if;
  ticket := gen_random_uuid();
  update tapzy_private.customer_mail set pin_digest=null,proof=ticket,proof_until=now()+interval '30 minutes' where id=job.id;
  return jsonb_build_object('proof',ticket);
end;
$$;

create or replace function public.unsubscribe_offer(mail_id uuid)
returns boolean language sql security definer set search_path = '' as $$
  insert into tapzy_private.offer_opt_out(email)
    select o.email from tapzy_private.customer_mail m join public.orders o on o.id=m.order_id
      where m.id=mail_id and m.kind='offer'
    on conflict(email) do nothing;
  select true;
$$;

create or replace function tapzy_private.validate_order()
returns trigger language plpgsql set search_path = '' as $$
declare
  item jsonb;
  seen text[] := '{}';
  amount numeric := 0;
begin
  if new.items is null and new.package is not null and new.quantity is not null
     and new.idempotency_key is null and new.subtotal is null and new.delivery_fee is null then
    return new;
  end if;
  if new.items is null or jsonb_typeof(new.items) <> 'array'
     or jsonb_array_length(new.items) not between 1 and 20
     or new.subtotal is null or new.delivery_fee is null or new.delivery_fee < 0
     or new.subtotal::bigint + new.delivery_fee - new.discount_amount <> new.total_amount
     or new.idempotency_key is null or nullif(new.confirmation_token, '') is null
     or jsonb_typeof(coalesce(new.setup, '{}'::jsonb)) <> 'object' then
    raise exception 'Invalid storefront order' using errcode = '23514';
  end if;
  for item in select value from jsonb_array_elements(new.items) loop
    if jsonb_typeof(item) <> 'object'
       or jsonb_typeof(item->'sku') is distinct from 'string'
       or length(btrim(item->>'sku')) not between 1 and 40 or (item->>'sku') = any(seen)
       or jsonb_typeof(item->'name') is distinct from 'string' or btrim(item->>'name') = ''
       or jsonb_typeof(item->'pack') is distinct from 'string' or btrim(item->>'pack') = ''
       or jsonb_typeof(item->'qty') is distinct from 'number'
       or jsonb_typeof(item->'price') is distinct from 'number'
       or jsonb_typeof(item->'total') is distinct from 'number'
       or (item->>'qty') !~ '^([1-9]|1[0-9]|20)$'
       or (item->>'price') !~ '^[1-9][0-9]*$'
       or (item->>'total')::numeric <> (item->>'qty')::numeric * (item->>'price')::numeric then
      raise exception 'Invalid order item' using errcode = '23514';
    end if;
    seen := array_append(seen, item->>'sku');
    amount := amount + (item->>'total')::numeric;
  end loop;
  if amount <> new.subtotal then
    raise exception 'Invalid order subtotal' using errcode = '23514';
  end if;
  return new;
end;
$$;

-- Recheck payment, delivery, cancellation and opt-outs at send time, including on retries.
create or replace view tapzy_private.due_customer_mail as
  select m.id, m.due_at from tapzy_private.customer_mail m join public.orders o on o.id=m.order_id
  where m.sent_at is null and m.failed_at is null and m.due_at <= now()
    and o.order_status <> 'cancelled'
    and (m.kind='confirmation' or
      (o.order_status='completed' and o.payment_status='paid' and m.requested_at is not null
       and not exists(select 1 from tapzy_private.offer_opt_out x where x.email=o.email)));
revoke all on tapzy_private.due_customer_mail from public, anon, authenticated;

create or replace function public.claim_customer_mail(preferred uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  job tapzy_private.customer_mail;
  result jsonb;
begin
  update tapzy_private.customer_mail set failed_at=now(),lease=null
    where sent_at is null and failed_at is null and due_at <= now()
      and (attempts>=6 or uncertain_since < now()-interval '23 hours');
  select m.* into job from tapzy_private.customer_mail m join tapzy_private.due_customer_mail d on d.id=m.id
    where (preferred is null or m.order_id=preferred) and m.sent_at is null and m.failed_at is null and m.due_at<=now()
    order by m.due_at limit 1 for update of m skip locked;
  if not found then return null; end if;
  update tapzy_private.customer_mail set attempts=attempts+1, lease=gen_random_uuid(),
    due_at=now()+interval '2 minutes', uncertain_since=coalesce(uncertain_since,now())
    where id=job.id returning * into job;
  select jsonb_build_object('id',job.id,'kind',job.kind,'lease',job.lease,'code',job.code,
    'order',jsonb_build_object('order_number',o.order_number,'customer_name',o.customer_name,'email',o.email,
      'items',o.items,'delivery_fee',o.delivery_fee,'discount_amount',o.discount_amount,
      'total_amount',o.total_amount,'payment_method',o.payment_method))
    into result from public.orders o where o.id=job.order_id;
  return result;
end;
$$;

create or replace function public.finish_customer_mail(mail_id uuid, reservation uuid, outcome text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if outcome is null or outcome not in ('sent','rejected','unknown') then raise exception 'Invalid outcome'; end if;
  update tapzy_private.customer_mail set lease=null,
    sent_at=case when outcome='sent' then now() end,
    failed_at=case when outcome<>'sent' and attempts>=6 then now() end,
    uncertain_since=case when outcome='unknown' or (outcome='rejected' and uncertain_since<due_at-interval '2 minutes') then uncertain_since end,
    due_at=now()+(array[1,5,15,60,240,240])[attempts]*interval '1 minute'
    where id=mail_id and lease=reservation and sent_at is null and failed_at is null;
  return found;
end;
$$;

create or replace function public.coupon_report(requested_page integer)
returns jsonb language sql stable security definer set search_path = '' as $$
  with offers as (
    select o.order_number,o.email, right(m.code,4) as ending,m.sent_at,m.sent_at+interval '72 hours' as expires_at,
      m.redeemed_at,r.order_number as used_on,
      case when m.redeemed_at is not null then 'redeemed'
           when m.sent_at<=now()-interval '72 hours' then 'expired'
           when o.order_status='cancelled' or o.payment_status='failed' then 'cancelled'
           when m.sent_at is not null and (o.payment_status<>'paid' or o.order_status<>'completed') then 'on hold'
           when m.sent_at is not null then 'active'
           when x.email is not null then 'unsubscribed'
           when m.failed_at is not null then 'failed' else 'pending' end as status,
      coalesce(m.sent_at,o.created_at) as event_at
    from tapzy_private.customer_mail m join public.orders o on o.id=m.order_id
    left join public.orders r on r.id=m.redeemed_order
    left join tapzy_private.offer_opt_out x on o.email=x.email
    where m.kind='offer'
  )
  select jsonb_build_object('issued',count(sent_at),'redeemed',count(redeemed_at),
    'expired',count(*) filter(where status='expired'),'total',count(*),
    'rows',coalesce((select jsonb_agg(s) from
      (select * from offers order by event_at desc,order_number limit 20 offset (greatest(1,requested_page)-1)*20) s),'[]'::jsonb))
  from offers;
$$;

revoke all on function public.coupon_challenge(text,text,text,text,boolean),public.unsubscribe_offer(uuid),
  public.claim_customer_mail(uuid),public.finish_customer_mail(uuid,uuid,text),public.coupon_report(integer)
  from public,anon,authenticated;
grant execute on function public.coupon_challenge(text,text,text,text,boolean),public.unsubscribe_offer(uuid),
  public.claim_customer_mail(uuid),public.finish_customer_mail(uuid,uuid,text),public.coupon_report(integer)
  to service_role;

create or replace function public.order_health()
returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object(
    'ready', has_table_privilege('service_role','public.orders','SELECT')
      and has_table_privilege('service_role','public.orders','INSERT')
      and has_table_privilege('service_role','public.orders','UPDATE')
      and has_table_privilege('service_role','public.order_history','SELECT')
      and (select count(*) = 5 from pg_trigger where tgrelid = 'public.orders'::regclass
        and tgname in ('orders_record','orders_validate','orders_updated_at','orders_check_reward','orders_customer_mail') and tgenabled in ('O','A'))
      and to_regprocedure('public.admin_orders(text,text,text,text,text,integer)') is not null
      and to_regprocedure('public.order_receipt(text)') is not null
      and to_regprocedure('public.request_order_offer(text,text)') is not null
      and exists (select 1 from pg_index where indexrelid = to_regclass('public.orders_idempotency_key_idx')
        and indisvalid and indisunique),
    'failed', count(*) filter (where failed_at is not null) + (select count(*) from tapzy_private.customer_mail where failed_at is not null),
    'overdue', count(*) filter (where failed_at is null and due_at < now() - interval '1 hour') + (select count(*) from tapzy_private.due_customer_mail where due_at < now()-interval '1 hour')
  ) from tapzy_private.order_alerts where sent_at is null;
$$;

create or replace function public.admin_orders(
  search_text text, order_filter text, payment_filter text, method_filter text,
  sort_by text, requested_page integer
) returns jsonb language sql stable security invoker set search_path = '' as $$
  with term as (
    select lower(btrim(left(coalesce(search_text, ''), 100))) as q
  ), search as (
    select q, case when q ~ '^[+()0-9 .-]+$'
      then nullif(regexp_replace(regexp_replace(q, '[^0-9]', '', 'g'), '^(0092|92)0?', '0'), '')
    end as digits from term
  ), totals as (
    select count(*) as all_orders,
      count(*) filter (where order_status = 'pending') as new_orders,
      count(*) filter (where payment_status = 'pending_verification') as verification,
      count(*) filter (where order_status = 'completed') as delivered
    from public.orders
  ), matches as materialized (
    select o.id, o.created_at, o.total_amount from public.orders o cross join search
    where (order_filter is null or o.order_status = order_filter)
      and (payment_filter is null or o.payment_status = payment_filter)
      and (method_filter is null or o.payment_method = method_filter)
      and (q = '' or strpos(lower(o.order_number), q) > 0 or strpos(lower(o.customer_name), q) > 0
        or strpos(o.email, q) > 0 or strpos(lower(o.city), q) > 0 or strpos(lower(o.business_name), q) > 0
        or (digits is not null and strpos(
          regexp_replace(regexp_replace(o.phone, '[^0-9]', '', 'g'), '^(0092|92)0?', '0'), digits
        ) > 0))
  ), bounds as (
    select count(*) as total, 10 as size,
      least(greatest(requested_page, 1), greatest(1, (count(*) + 9) / 10)) as page
    from matches
  ), visible as (
    select * from matches
    order by case when sort_by = 'highest' then total_amount end desc,
      case when sort_by = 'lowest' then total_amount end asc,
      case when sort_by = 'oldest' then created_at end asc,
      created_at desc, id desc
    limit 10 offset (select (page - 1) * size from bounds)
  )
  select jsonb_build_object('counts', to_jsonb(totals), 'page', page, 'size', size, 'total', total,
    'orders', coalesce((
      select jsonb_agg(to_jsonb(row_data) order by
        case when sort_by = 'highest' then v.total_amount end desc,
        case when sort_by = 'lowest' then v.total_amount end asc,
        case when sort_by = 'oldest' then v.created_at end asc,
        v.created_at desc, v.id desc)
      from visible v cross join lateral (
        select o.id, o.order_number, o.customer_name, o.email, o.discount_amount, o.phone, o.city, o.complete_address, o.items,
          o.setup, o.subtotal, o.delivery_fee, o.total_amount, o.payment_method, o.payment_status,
          o.order_status, o.customer_notes, o.created_at, o.updated_at, o.package, o.quantity,
          o.google_review_url, o.business_name, (
            select coalesce(jsonb_agg(h order by h.changed_at desc, h.id desc), '[]'::jsonb)
            from public.order_history h where h.order_id = o.id
          ) as order_history
        from public.orders o where o.id = v.id
      ) row_data
    ), '[]'::jsonb))
  from bounds cross join totals;
$$;
revoke all on function public.admin_orders(text,text,text,text,text,integer) from public, anon, authenticated;
grant execute on function public.admin_orders(text,text,text,text,text,integer) to service_role;
notify pgrst, 'reload schema';
commit;
