# Storefront order operations

## Local review

Run `npm test` for isolated PostgreSQL and application tests. Run `npm run preview:local` for a temporary store on port 3000. After a local build with public tracking variables empty, `npm run preview:local -- --built` serves port 3001. Each launch generates a new admin password and starts with sample orders. Closing the server discards the data. Use fictional information and avoid real payments and external messages.

With the built preview running, use `npm run check:store -- 3001` from another terminal. Substitute the preview port if using `PREVIEW_PORT`. This read-only check stays on the local machine and checks public HTML, catalog offers, search metadata, redirects and missing pages.

Open **Admin → Coupons → Local test inbox**. Use **Process due emails & refresh** to simulate the scheduler on fictional orders. Use the active code from the email with `demo@example.test` and `03000000004`. The six-digit verification code will appear in the local inbox on refresh. The preview adapter stores mail in memory and does not contact Resend. Never set `TAPZY_PREVIEW_URL` on the hosted site.

## Rollout after approval

1. Back up the database and verify a restore in staging. Rehearse the upgrade there with a test mailbox. Confirm that migrations through 003 are present. For an empty development database, use `setup.sql`.
2. Configure the server variables in `.env.example` including a strong admin password, Supabase credentials, Resend key, verified sender, owner mailbox and a random `CRON_SECRET`. Keep them out of client bundles and logs. Verify [Vercel cron authentication](https://vercel.com/docs/cron-jobs/manage-cron-jobs).
3. Pause checkout and let outstanding writes finish. Apply any missing migrations in order through `006_customer_mail.sql` and switch to the matching application. The SQL can be reapplied. Existing orders receive no historical emails or synthetic history. Version 006 requires email for new storefront orders. Earlier storefront versions cannot insert those orders after the upgrade.
4. Check public `GET /api/health/`, admin login, order placement, payment and status history, customer receipt and owner delivery. Verify a retry of the same checkout creates one order and one alert. Verify the authorized scheduled request in staging. Resume checkout after checks pass.
5. If rollback is needed, pause checkout and scheduled sending, preserve orders and the queue, and reconcile delivery before switching senders. Rehearse any restore on a separate database and account for orders placed after the backup.

## Reviewing orders

The four shortcuts show totals across all orders. Selecting one clears other filters and keeps the sort order. Search by order number, name, legacy business name, phone or city. Searches and filters stay in the open page and reset on reload. Open a row to check the shipping details and history. Saving a change refreshes the list and removes orders that no longer match the active filters. Check an older order on another page when verifying the migration.

## Confirmations and coupons

Every new storefront order queues a confirmation. The customer can choose **Email me the offer** on their receipt during the seven days after purchase. The server checks the private receipt cookie and the order number together. It stores the request time on one offer per order. Refreshing, clicking twice or retrying checkout cannot create extra offers.

The 15% coupon is due 240 hours after purchase, once the order is marked delivered and paid. The next worker run picks it up. Cancellations and unsubscribes prevent outstanding offers. Unsubscribing suppresses future offers for the address and leaves confirmations and previously issued discounts intact.

The customer must provide the original email, phone and coupon, then verify a six-digit PIN. A PIN lasts 10 minutes with five attempts and a 60-second resend delay. Verification lasts up to 30 minutes. The database rechecks eligibility and the 72-hour coupon lifetime when saving the order. Discount and redemption commit together. Only the merchandise subtotal is discounted and the original subtotal determines free delivery.

Before launch test with a private mailbox in staging. Verify the Resend domain, sender, shop URL in the offer link and unsubscribe action. Confirm that opening the receipt alone queues no offer. After requesting an offer, reload the receipt and check that it still shows the saved choice. Verify the request in **Admin → Coupons**.

## Monitoring and recovery

Public checks return only readiness and never send mail. HTTP 503 indicates a database issue, missing mail configuration, a failed job or one over an hour overdue. The existing schedule calls the route daily at 04:00 UTC. A bearer-authenticated request processes up to four owner jobs and 40 customer messages within the worker time budget. Without the secret, scheduled maintenance cannot run. Check volumes and the oldest eligible job before increasing the schedule or worker capacity.

After checkout the worker attempts the saved order and can pick up one older job. A two-minute reservation protects each attempt. Retries become eligible after 1, 5, 15, 60 and 240 minutes. Actual delivery depends on traffic and the scheduled run. After six rounds or 23 hours of uncertain delivery, the next eligible claim holds the job for review. A lost email response can trigger an immediate retry using the same [Resend idempotency key](https://resend.com/docs/dashboard/emails/idempotency-keys). Unconfirmed database writes can only trigger a best-effort warning until the order is verified.

Inspect pending jobs from a privileged database console.

```sql
select o.order_number, a.attempts, a.due_at, a.uncertain_since, a.failed_at
from tapzy_private.order_alerts a
join public.orders o on o.id = a.order_id
where a.sent_at is null
order by a.due_at;

select o.order_number, m.kind, m.attempts, m.due_at, m.failed_at
from tapzy_private.customer_mail m
join public.orders o on o.id=m.order_id
where m.sent_at is null and (m.failed_at is not null
  or m.id in (select id from tapzy_private.due_customer_mail))
order by m.due_at;
```

Match the order number to the provider delivery record and owner inbox before resending. Resolve the provider problem first. Never bulk reset ambiguous jobs. Keep customer information out of incident reports.

Sign-in allows eight submissions in ten minutes, coupon verification allows twelve requests in ten minutes, checkout allows twenty per minute and public checks allow thirty per minute. Each limit uses a separate hashed source bucket on Vercel. Other environments share one bucket per action. During a database outage each process enforces its own temporary limits.
