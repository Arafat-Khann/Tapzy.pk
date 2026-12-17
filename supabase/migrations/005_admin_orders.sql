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
