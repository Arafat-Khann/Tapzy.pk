import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { localDatabase, insertOrder, sample, sql, rest } from "./database.mjs";
import "./ts-loader.mjs";

const { parseOrder } = await import("../lib/order-input.ts");
const { createOrder } = await import("../lib/orders.ts");

let db;
const scalar = async (query, args) => Object.values((await db.query(query, args)).rows[0])[0];
const change = (id, status) => db.query("update public.orders set order_status=$1 where id=$2", [status, id]);

before(async () => {
  db = await localDatabase();
  for (const name of ["001_create_orders", "002_update_review_packages", "003_storefront_orders"]) {
    await db.exec(await sql("migrations/" + name + ".sql"));
  }
  await db.exec(`insert into public.orders(customer_name,phone,city,complete_address,package,quantity,payment_method,total_amount)
    values ('Legacy','03000000000','Islamabad','Test street','single_card',1,'cod',2000)`);
  await db.exec(await sql("migrations/004_order_operations.sql"));
  await db.exec(await sql("migrations/005_admin_orders.sql"));
  await db.exec(await sql("migrations/006_customer_mail.sql"));
  await db.exec(await sql("setup.sql"));
});
after(async () => { await db?.close(); });

test("upgrading and reapplying setup preserves existing orders without backfilling alerts or history", async () => {
  assert.equal(await scalar("select count(*)::int from public.orders"), 1);
  assert.equal(await scalar("select count(*)::int from public.order_history"), 0);
  assert.equal(await scalar("select count(*)::int from tapzy_private.order_alerts"), 0);
  await db.exec("set role service_role; update public.orders set order_status='confirmed'; reset role;");
  assert.equal(await scalar("select previous_order_status from public.order_history"), "pending");
});

test("malformed lines, mismatched totals and missing storefront fields roll back completely", async () => {
  const { items: [line] } = sample();
  for (const change of [{ email: null }, { email: "invalid" }, { items: [] }, { items: null }, { items: [line, line] }, { items: [{ ...line, qty: 0 }] },
    { items: [{ ...line, total: 1 }] }, { items: [{ ...line, price: "2000" }] }, { items: [{}] },
    { delivery_fee: -1 }, { total_amount: 2400 }, { setup: [] }, { subtotal: null }, { idempotency_key: null }]) {
    await assert.rejects(insertOrder(db, { ...sample(), ...change }), error => error.code === "23514");
  }
  assert.equal(await scalar("select count(*)::int from tapzy_private.order_alerts"), 0);
});

test("service role can record a new order, retries and no-op edits create no duplicate entries", async () => {
  await db.exec("set role service_role");
  const input = sample();
  const [row] = await insertOrder(db, input);
  assert.deepEqual(await insertOrder(db, input), []);
  await change(row.id, "pending");
  await change(row.id, "confirmed");
  await db.query("update public.orders set payment_status='paid' where id=$1", [row.id]);
  const [current] = await rest(db, "GET", new URL("https://example.invalid/rest/v1/orders?confirmation_token=eq." + row.confirmation_token), {});
  assert.equal(current.order_history.length, 3);
  assert.equal(current.order_history[0].previous_payment_status, "pending_verification");
  assert.equal(current.order_history[1].order_status, "confirmed");
  await db.exec("reset role");
  assert.equal(await scalar("select count(*)::int from tapzy_private.order_alerts"), 1);
});

test("claim, lease expiry, stale acknowledgements, retries and successful delivery", async () => {
  const claim = () => scalar("select public.claim_order_alert(null)");
  const finish = (job, outcome) => scalar("select public.finish_order_alert($1,$2,$3)", [job.order.id, job.lease, outcome]);
  const expire = () => db.exec("update tapzy_private.order_alerts set due_at=now()-interval '1 second'");
  const first = await claim();
  assert.ok(!("confirmation_token" in first.order));
  assert.equal(await claim(), null);
  await expire();
  const second = await claim();
  assert.notEqual(first.lease, second.lease);
  assert.equal(await finish(first, "sent"), false);
  assert.equal(await finish(second, "rejected"), true);
  assert.equal(await claim(), null);
  await expire();
  const last = await claim();
  assert.equal(await finish(last, "sent"), true);
  assert.equal(await claim(), null);
});

test("ambiguous alerts outside the retry window are held for manual review", async () => {
  const [row] = await insertOrder(db, sample());
  await db.query("select public.claim_order_alert($1)", [row.id]);
  await db.query("update tapzy_private.order_alerts set due_at=now(), uncertain_since=now()-interval '25 hours' where order_id=$1", [row.id]);
  assert.equal(await scalar("select public.claim_order_alert($1)", [row.id]), null);
  assert.equal((await scalar("select public.order_health()")).failed, 1);
});

test("a later rejection cannot erase an earlier ambiguous send", async () => {
  const [row] = await insertOrder(db, sample());
  const claim = () => scalar("select public.claim_order_alert($1)", [row.id]);
  const finish = (job, status) => scalar("select public.finish_order_alert($1,$2,$3)", [row.id, job.lease, status]);
  await finish(await claim(), "unknown");
  await db.query("update tapzy_private.order_alerts set due_at=now(), uncertain_since=now()-interval '22 hours' where order_id=$1", [row.id]);
  await finish(await claim(), "rejected");
  assert.equal(await scalar("select uncertain_since < now()-interval '21 hours' from tapzy_private.order_alerts where order_id=$1", [row.id]), true);
});

test("request limits are isolated by bucket and recover after expiry", async () => {
  const take = key => scalar("select public.take_request_slot($1,2,60)", [key]);
  assert.deepEqual(await Promise.all(["a","a","a","b"].map(take)), [true,true,false,true]);
  await db.exec("update tapzy_private.request_limits set expires_at=now()-interval '1 second'");
  assert.equal(await take("a"), true);
});

test("health checks detect missing write privileges or disabled triggers", async () => {
  const ready = async () => (await scalar("select public.order_health()")).ready;
  assert.equal(await ready(), true);
  await db.exec("revoke insert on public.orders from service_role");
  assert.equal(await ready(), false);
  await db.exec("grant insert on public.orders to service_role; alter table public.orders disable trigger orders_record");
  assert.equal(await ready(), false);
  await db.exec("alter table public.orders enable trigger orders_record");
  assert.equal(await ready(), true);
});

test("customer roles cannot read the history or run maintenance functions", async () => {
  for (const role of ["anon", "authenticated"]) {
    await db.exec("set role " + role);
    for (const query of ["select * from public.order_history", "select public.claim_order_alert(null)",
      "select public.order_health()", "select public.take_request_slot('sample',2,60)",
      "select public.coupon_report(1)", "select public.claim_customer_mail(null)",
      "select public.order_receipt('token')", "select public.request_order_offer('token','order')",
      "select public.admin_orders('',null,null,null,'newest',1)"]) {
      await assert.rejects(db.query(query), error => error.code === "42501");
    }
    await db.exec("reset role");
  }
});

const dashboard = (search = "", status = null, payment = null, method = null, sort = "newest", page = 1) =>
  scalar("select public.admin_orders($1,$2,$3,$4,$5,$6)", [search,status,payment,method,sort,page]);

test("admin searches are literal, include legacy orders and omit checkout secrets", async () => {
  await db.exec("set role service_role");
  const [row] = await insertOrder(db, { ...sample(), customer_name: "Ali O'Brien", phone: "03123456789", city: "Multan" });
  for (const search of ["o'BRIEN", "Multan", row.order_number.toLowerCase(), "+92 312-3456789", "3456789"]) {
    const result = await dashboard(search);
    assert.equal(result.total, 1);
    assert.equal(result.orders[0].id, row.id);
    assert.equal(result.orders[0].order_history.length, 1);
    assert.ok(!("confirmation_token" in result.orders[0]) && !("idempotency_key" in result.orders[0]));
  }
  assert.equal((await dashboard("Legacy")).orders[0].package, "single_card");
  assert.equal((await dashboard("%_")).total, 0);
});

test("combined filters, totals, stable sorting and last-page clamping", async () => {
  for (let i = 1; i <= 13; i++) {
    await insertOrder(db, { ...sample(), customer_name: "Paging " + i, delivery_fee: i, total_amount: 2000+i,
      payment_method: "cod", payment_status: "pending", order_status: i === 13 ? "completed" : "shipped" });
  }
  const page = (n, sort = "highest") => dashboard("Paging", "shipped", "pending", "cod", sort, n);
  const first = await page(1);
  const last = await page(99);
  assert.equal(first.total, 12);
  assert.equal(first.orders.length, 10);
  assert.equal(first.orders[0].total_amount, 2012);
  assert.equal((await page(1, "lowest")).orders[0].total_amount, 2001);
  assert.equal(last.page, 2);
  assert.equal(new Set([...first.orders, ...last.orders].map(row => row.id)).size, 12);
  assert.deepEqual(first.counts, (await dashboard()).counts);
  assert.equal((await dashboard("Paging", null, "paid")).total, 0);
  assert.equal((await dashboard("Paging", null, null, "bank_transfer")).total, 0);
  await db.exec("reset role");
});

const claimMail = id => scalar("select public.claim_customer_mail($1)", [id]);
const finishMail = (job, outcome = "sent") =>
  scalar("select public.finish_customer_mail($1,$2,$3)", [job.id, job.lease, outcome]);
const pin = (code, data, verify = false, digest = "a".repeat(64)) =>
  scalar("select public.coupon_challenge($1,$2,$3,$4,$5)", [code,data.email,data.phone,digest,verify]);
const due = id => db.query("update tapzy_private.customer_mail set due_at=now() where order_id=$1", [id]);
const report = () => scalar("select public.coupon_report(1)");
const receipt = row => scalar("select public.order_receipt($1)", [row.confirmation_token]);
const requestOffer = row => scalar("select public.request_order_offer($1,$2)", [row.confirmation_token,row.order_number]);

test("review packs are priced on the server and survive checkout, receipt and admin readback", async t => {
  // Route the real order writer through the preview adapter, never a live Supabase project.
  t.mock.property(process, "env", { ...process.env, SUPABASE_URL: "https://example.invalid", SUPABASE_SERVICE_ROLE_KEY: "test" });
  t.mock.method(globalThis, "fetch", async (url, init) =>
    Response.json(await rest(db, init.method, new URL(url), JSON.parse(init.body))));
  await db.exec("begin; set local role service_role");
  t.after(() => db.exec("rollback"));

  const customer = {
    name: "Pack Test", phone: "03000000000", email: "packs@example.test",
    city: "Islamabad", address: "Example address", payment: "cod",
  };
  for (const [cards, standard, custom] of [
    [1, 2000, 2500], [2, 3500, 4500], [3, 5000, 6500], [5, 8000, 9500], [10, 15000, 18000],
  ]) {
    for (const [id, name, price] of [["review", "Google Review Card", standard], ["custom", "Custom Design Review Card", custom]]) {
      const sku = `${id}-${cards}`;
      const pack = cards === 1 ? "1 card" : `${cards} cards`;
      for (const qty of [1, 2]) {
        const lines = [{ sku, qty, cards: 99, price: 1, total: 1 }];
        const { order } = parseOrder({ ...customer, lines });
        assert.deepEqual(order?.lines, [{ sku, qty }], sku);
        const { order: saved } = await createOrder(order, crypto.randomUUID());
        const subtotal = price * qty;
        const delivery = subtotal >= 5000 ? 0 : 300;
        assert.deepEqual((await claimMail(saved.id)).order.items, saved.items, sku);
        for (const row of [saved, await receipt(saved), (await dashboard(saved.order_number)).orders[0]]) {
          assert.deepEqual(row.items, [{ sku, name, pack, cards, qty, price, total: subtotal }], sku);
          assert.deepEqual([row.subtotal, row.delivery_fee, row.total_amount], [subtotal, delivery, subtotal + delivery], sku);
        }
      }
    }
  }
});

test("confirmations are automatic even without marketing consent and never duplicate on retries", async () => {
  const data = sample();
  const [row] = await insertOrder(db,data);
  const confirmation = await claimMail(row.id);
  assert.equal(confirmation.kind, "confirmation");
  assert.equal(confirmation.order.email, data.email);
  assert.equal(await claimMail(row.id), null);
  await finishMail(confirmation, "rejected");
  await due(row.id);
  const retry = await claimMail(row.id);
  assert.equal(retry.id, confirmation.id);
  assert.equal(await finishMail(confirmation), false);
  assert.equal(await finishMail(retry), true);
  assert.deepEqual(await insertOrder(db,data), []);
  assert.equal(await claimMail(row.id), null);
  assert.equal((await report()).total, 0);
});

test("the invitation needs the original receipt and ignores stale tabs, cancellations and failed payments", async () => {
  const [a] = await insertOrder(db, sample());
  const [b] = await insertOrder(db, sample());
  assert.equal(await receipt({confirmation_token:"invalid"}),null);
  const page = await receipt(a);
  assert.equal(page.offer_status,"available");
  assert.ok(!("confirmation_token" in page || "idempotency_key" in page || "coupon_code" in page));
  assert.equal(await requestOffer({...a, confirmation_token:b.confirmation_token}),false);
  await change(a.id,"cancelled");
  assert.equal((await receipt(a)).offer_status,null);
  assert.equal(await requestOffer(a),false);
  await db.query("update public.orders set payment_status='failed' where id=$1",[b.id]);
  assert.equal(await requestOffer(b),false);
  await db.query("update public.orders set payment_status='paid',created_at=now()-interval '7 days' where id=$1",[b.id]);
  assert.equal((await receipt(b)).offer_status,null);
  assert.equal(await requestOffer(b),false);
  assert.equal((await report()).total,0);
});

test("ten-day timing, eligibility, email and phone binding, one-time PIN and atomic redemption", async () => {
  const data = sample();
  const [row] = await insertOrder(db,data);
  await finishMail(await claimMail(row.id));
  await db.query("update public.orders set created_at=now()-interval '1 day' where id=$1",[row.id]);
  await db.exec("set role service_role");
  assert.equal((await receipt(row)).offer_status,"available");
  assert.deepEqual(await Promise.all([requestOffer(row),requestOffer(row)]),[true,true]);
  assert.equal((await receipt(row)).offer_status,"requested");
  assert.equal((await report()).total,1);
  await db.exec("reset role");
  assert.equal(await scalar("select m.due_at=o.created_at+interval '240 hours' from tapzy_private.customer_mail m join public.orders o on o.id=m.order_id where m.order_id=$1 and m.kind='offer'",[row.id]),true);
  await change(row.id,"completed");
  assert.equal(await claimMail(row.id),null);
  await due(row.id);
  assert.equal(await claimMail(row.id),null);
  await db.query("update public.orders set payment_status='paid', order_status='cancelled' where id=$1",[row.id]);
  assert.equal(await claimMail(row.id),null);
  await change(row.id,"completed");
  const offer = await claimMail(row.id);
  assert.equal(offer.kind, "offer");
  const { code } = offer;
  assert.equal(await pin(code, data), null);
  await finishMail(offer);
  assert.equal((await report()).issued,1);
  assert.equal(await pin(code,{ ...data, email: "wrong@example.test" }), null);
  assert.equal(await pin(code,{ ...data, phone: "03000000001" }), null);
  assert.ok((await pin(code,data)).requested);
  assert.equal(await pin(code,data), null);
  assert.equal(await pin(code,data,true,"b".repeat(64)), null);
  const { proof } = await pin(code,data,true);
  assert.equal(await pin(code,data,true), null);
  const redeem = { ...sample(),coupon_code:code,coupon_proof:proof,discount_amount:300,total_amount:2000 };
  for (const change of [{phone:"03000000001"}, {email:"other@example.test"}, {coupon_proof:crypto.randomUUID()},
    {discount_amount:301}, {total_amount:1999}]) {
    await assert.rejects(insertOrder(db,{...redeem,...change}),e=>["PZ015","23514"].includes(e.code));
  }
  assert.deepEqual(await insertOrder(db,{...redeem,idempotency_key:row.idempotency_key}),[]);
  assert.equal((await report()).redeemed,0);
  const race = await Promise.allSettled([insertOrder(db,redeem),insertOrder(db,{...redeem,idempotency_key:crypto.randomUUID()})]);
  assert.equal(race.filter(r=>r.status==="fulfilled").length,1);
  assert.equal((await report()).redeemed,1);
  assert.equal(await pin(code,data),null);
  assert.equal(await scalar("select coupon_proof from public.orders where coupon_code=$1",[code]),null);
});

test("expired offers and PINs are rejected and unsubscribe stops future offers only", async () => {
  const input = { ...sample(),email:"expiry@example.test",payment_status:"paid",order_status:"completed" };
  const [order] = await insertOrder(db,input);
  assert.equal(await requestOffer(order), true);
  await finishMail(await claimMail(order.id));
  await due(order.id);
  const offer = await claimMail(order.id);
  await finishMail(offer);
  await pin(offer.code,input);
  for(let i=0;i<5;i++) await pin(offer.code,input,true,"b".repeat(64));
  assert.equal(await pin(offer.code,input,true),null);
  await db.query("update tapzy_private.customer_mail set pin_at=now()-interval '61 seconds' where id=$1",[offer.id]);
  await pin(offer.code,input);
  await db.query("update tapzy_private.customer_mail set pin_at=now()-interval '11 minutes' where id=$1",[offer.id]);
  assert.equal(await pin(offer.code,input,true),null);
  await pin(offer.code,input);
  const { proof }=await pin(offer.code,input,true);
  await db.query("update tapzy_private.customer_mail set sent_at=now()-interval '72 hours' where id=$1",[offer.id]);
  assert.equal((await report()).expired,1);
  assert.equal(await pin(offer.code,input),null);
  await assert.rejects(insertOrder(db,{...sample(),email:input.email,coupon_code:offer.code,coupon_proof:proof,
    discount_amount:300,total_amount:2000}), e=>e.code==="PZ015");
  await scalar("select public.unsubscribe_offer($1)",[offer.id]);
  const [repeat] = await insertOrder(db,{...sample(),email:input.email,payment_status:"paid",order_status:"completed"});
  assert.equal((await receipt(repeat)).offer_status, null);
  assert.equal(await requestOffer(repeat), false);
  await finishMail(await claimMail(repeat.id));
  await due(repeat.id);
  assert.equal(await claimMail(repeat.id),null);
});
