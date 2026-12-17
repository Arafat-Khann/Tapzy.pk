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
