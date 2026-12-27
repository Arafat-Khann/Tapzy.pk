import assert from "node:assert/strict";
import { test } from "node:test";
import "./ts-loader.mjs";

const { parseOrder } = await import("../lib/order-input.ts");
const { quote } = await import("../lib/catalog.ts");
const { confirmation } = await import("../lib/confirmation.ts");
const { checkoutKey, finishCheckout, orderHelpLink } = await import("../lib/checkout.ts");
const { createOrder, updateOrder, listOrders, OrderConflict } = await import("../lib/orders.ts");
const { removeSubmittedItems, addToCart, cartLines, ensureInCart, changeQty } = await import("../lib/cart.ts");
const { deliverAlerts } = await import("../lib/order-alert.ts");
const { customerMessage } = await import("../lib/customer-mail.ts");
const { GET: health } = await import("../app/api/health/route.ts");
const { allowRequest } = await import("../lib/request-limit.ts");

const input = {
  email: "customer@example.test",
  lines: [{ sku: "review-1", qty: 1 }, { sku: "instagram-1", qty: 1 }],
  name: "Example Customer", phone: "03000000000", address: "Example address", city: "Islamabad",
  payment: "bank_transfer", setup: { google: "Sample restaurant" }, notes: "Call first",
};
const receipt = {
  items: quote(input.lines).items, setup: input.setup, payment_method: input.payment,
  payment_status: "pending_verification", order_status: "pending",
};

test("email is required, normalized, and checkout cannot opt in to a reward", () => {
  for (const email of [undefined,"","a@","not valid","first@last","a..b@shop.com","a@example.com\r\nbcc:x"]) {
    assert.ok(parseOrder({...input,email}).errors.email);
  }
  const { order } = parseOrder({...input,email:"  Ali+Shop@Example.COM ",offers:"true"});
  assert.equal(order.email,"ali+shop@example.com");
  assert.ok(!("offers" in order));
  assert.deepEqual(parseOrder({...input, offers:true, offer_opt_in:true}), parseOrder(input));
  assert.ok(parseOrder({...input,coupon:{code:"TAPZY-A",proof:""}}).errors.cart);
});

test("15% applies to sale prices, with shipping set before the discount", () => {
  for(const [sku,discount,delivery,total] of [["review-3",750,0,4250],["instagram-1",225,300,1575],["custom-2",675,300,4125]]) {
    const result = quote([{sku,qty:1}],true);
    assert.deepEqual([result.discount,result.delivery,result.total],[discount,delivery,total]);
  }
});

test("confirmation mail has saved totals and no private data or marketing", () => {
  const mail = customerMessage({kind:"confirmation",order:{...receipt,order_number:"TPZ-1234",email:input.email,
    customer_name:"<img> malicious",customer_notes:"PRIVATE",total_amount:3275,delivery_fee:300,discount_amount:525}});
  assert.equal(mail.to,input.email);
  for(const text of ["received order TPZ-1234", "preparing", "525", "3,275", "advance payment"]) assert.ok(mail.text.includes(text));
  assert.doesNotMatch(mail.html,/<img>|PRIVATE|Unsubscribe/);
});

test("mixed carts request only missing setup details and the relevant payment proof", () => {
  assert.deepEqual(confirmation(receipt).toSend, ["your Instagram username", "your payment screenshot"]);
  const items = [...receipt.items, { sku: "custom-1" }, { sku: "linkedin-1" }];
  assert.deepEqual(confirmation({ ...receipt, items, payment_method: "cod", setup: {} }).toSend,
    ["your logo and colours", "your business name or Google Maps link", "your Instagram username", "your LinkedIn profile link"]);
});

test("paid, failed, shipped and closed orders never request a new transfer", () => {
  assert.equal(confirmation(receipt).showTransfer, true);
  for (const payment_status of ["paid", "failed"]) {
    const view = confirmation({ ...receipt, payment_status });
    assert.equal(view.showTransfer, false);
    assert.ok(!view.toSend.includes("your payment screenshot"));
  }
  for (const order_status of ["shipped", "cancelled", "completed"]) {
    const view = confirmation({ ...receipt, order_status });
    assert.equal(view.showTransfer, false);
    assert.deepEqual(view.toSend, []);
    assert.equal(view.showDelivery, order_status === "shipped");
  }
});

test("WhatsApp help includes edited totals, payment, setup and notes", () => {
  const changed = { ...input, lines: [{ sku: "review-1", qty: 2 }] };
  const text = new URL(orderHelpLink(changed)).searchParams.get("text");
  for (const part of ["4,300", "Advance payment", "Sample restaurant", "Call first", "2 x"]) assert.ok(text.includes(part));
});

test("checkout reuses a tab key across reloads, then rotates it after completion", async () => {
  const data = new Map();
  globalThis.window = { sessionStorage: {
    getItem: key => data.get(key), setItem: (key, value) => data.set(key, value), removeItem: key => data.delete(key),
  } };
  const first = checkoutKey();
  const reloaded = await import("../lib/checkout.ts?reload");
  assert.equal(reloaded.checkoutKey(), first);
  reloaded.finishCheckout();
  assert.notEqual(reloaded.checkoutKey(), first);
  finishCheckout();
  assert.equal(data.size, 0);
  delete globalThis.window;
});

test("stored cart data ignores malformed entries and merges duplicate packs within limits", () => {
  assert.deepEqual(cartLines({}), []);
  assert.deepEqual(cartLines([null, { sku: "missing", qty: 2 }, { sku: "custom-1", qty: 2.5 },
    { sku: "custom-1", qty: 0 }, { sku: "review-3", qty: 21 }, { sku: "review-1", qty: 12, price: 1 },
    { sku: "review-1", qty: 15 }, { sku: "linkedin-1", qty: 1 }]),
  [{ sku: "review-1", qty: 20 }, { sku: "linkedin-1", qty: 1 }]);
});

test("only real additions count, and remove and undo preserve other tab edits", t => {
  let stored = null;
  globalThis.window = { localStorage: { getItem: () => stored, setItem: (_, value) => { stored = value; } } };
  t.after(() => { delete globalThis.window; });
  assert.equal(ensureInCart("review-1"), true);
  assert.equal(ensureInCart("review-1"), false);
  assert.equal(changeQty("review-1", 19), true);
  assert.equal(addToCart("review-1"), false);
  assert.equal(changeQty("review-1", -20), true);
  assert.deepEqual(JSON.parse(stored), []);
  stored = JSON.stringify([{ sku: "instagram-1", qty: 2 }]);
  assert.equal(changeQty("review-1", 20), true);
  assert.equal(changeQty("missing", 1), false);
  assert.equal(changeQty("review-1", -21), false);
  assert.deepEqual(JSON.parse(stored), [{ sku: "instagram-1", qty: 2 }, { sku: "review-1", qty: 20 }]);
});

test("cart operations work in temporary memory when local storage is blocked", async t => {
  globalThis.window = { get localStorage() { throw Error("Blocked"); } };
  t.after(() => { delete globalThis.window; });
  const cart = await import("../lib/cart.ts?blocked");
  assert.equal(cart.ensureInCart("review-2"), true);
  assert.equal(cart.ensureInCart("review-2"), false);
  assert.equal(cart.changeQty("review-2", -1), true);
  assert.equal(cart.ensureInCart("review-2"), true);
});

test("successful checkout preserves extra items added from a second tab", () => {
  let state = null;
  globalThis.window = { localStorage: { getItem: () => state, setItem: (_, value) => { state = value; } } };
  addToCart("review-1");
  const extra = { sku: "linkedin-1", qty: 1 };
  state = JSON.stringify([{ sku: "review-1", qty: 2 }, extra]);
  removeSubmittedItems([{ sku: "review-1", qty: 1 }]);
  assert.deepEqual(JSON.parse(state), [{ sku: "review-1", qty: 1 }, extra]);
  delete globalThis.window;
});

test("validation merges duplicate lines and applies delivery at the correct boundary", () => {
  const { order } = parseOrder({ ...input, lines: [...input.lines, input.lines[0]] });
  assert.equal(order.lines[0].qty, 2);
  assert.equal(quote(order.lines).delivery, 0);
  assert.equal(quote([{ sku: "review-3", qty: 1 }]).delivery, 0);
  assert.equal(quote(input.lines).delivery, 300);
});

test("editing large packs in a mixed cart recalculates delivery without repricing profile cards", t => {
  let stored = JSON.stringify([{ sku: "instagram-1", qty: 1 }, { sku: "linkedin-1", qty: 1 }]);
  globalThis.window = { localStorage: { getItem: () => stored, setItem: (_, value) => { stored = value; } } };
  t.after(() => { delete globalThis.window; });
  for (const [sku, delta, delivery, total] of [
    ["review-5", 1, 0, 11000], ["custom-10", 1, 0, 29000], ["review-5", 1, 0, 37000],
    ["custom-10", -1, 0, 19000], ["review-5", -1, 0, 11000], ["review-5", -1, 300, 3300],
  ]) {
    assert.ok(changeQty(sku, delta));
    const summary = quote(JSON.parse(stored));
    assert.deepEqual(summary.items.slice(0, 2).map(item => item.price), [1500, 1500]);
    assert.deepEqual([summary.delivery, summary.total], [delivery, total], sku);
  }
});

// All database requests are intercepted in this test process.
process.env.SUPABASE_URL = "https://example.invalid";
process.env.SUPABASE_SERVICE_ROLE_KEY = "test";

test("lost insert response recovers the saved receipt and distinguishes a later retry", async t => {
  let saved;
  const key = crypto.randomUUID();
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (init.method === "POST") {
      if (saved) return Response.json([]);
      saved = JSON.parse(init.body);
      throw new Error("Simulated response loss after commit");
    }
    assert.equal(new URL(url).searchParams.get("idempotency_key"), "eq." + key);
    return Response.json([saved]);
  });
  const recovered = await createOrder(input, key);
  assert.equal(recovered.isNew, true);
  assert.equal(recovered.order.google_review_url, null);
  const retry = await createOrder(input, key);
  assert.equal(retry.isNew, false);
  assert.equal(retry.order.confirmation_token, recovered.order.confirmation_token);
  for (const change of [{ payment: "cod" }, { email: "new@example.test" }, { notes: "" }, { setup: {} }, { phone: "03000000001" }]) {
    await assert.rejects(createOrder({ ...input, ...change }, key), OrderConflict);
  }
});

test("unverified writes cannot report success", async t => {
  t.mock.method(globalThis, "fetch", async () => Response.json([], { status: 503 }));
  await assert.rejects(createOrder(input, crypto.randomUUID()));
});

test("a stale admin submission cannot reset an already paid order", async t => {
  const version = "2026-01-02T00:00:00.123456+00:00";
  const row = { updated_at: version, payment_status: "pending_verification" };
  t.mock.method(globalThis, "fetch", async (url, init) => {
    const q = new URL(url).searchParams;
    assert.equal(q.get("id"), "eq.sample");
    if (q.get("updated_at") !== "eq." + row.updated_at) return Response.json([]);
    Object.assign(row, JSON.parse(init.body), { updated_at: "new version" });
    return Response.json([{ id: "sample" }]);
  });
  assert.equal(await updateOrder("sample", version, { payment_status: "paid", order_status: "pending" }), true);
  assert.equal(await updateOrder("sample", version, { payment_status: "pending", order_status: "confirmed" }), false);
  assert.equal(row.payment_status, "paid");
});

test("admin search stays in the POST body and validates sort and filter arguments", async t => {
  t.mock.method(globalThis, "fetch", async (url, init) => {
    assert.ok(url.endsWith("/rpc/admin_orders"));
    assert.equal(init.method, "POST");
    assert.equal(init.cache, "no-store");
    assert.deepEqual(JSON.parse(init.body), {
      search_text: "03000000000", order_filter: "confirmed", payment_filter: null, method_filter: "cod",
      sort_by: "newest", requested_page: 1,
    });
    return Response.json({ total: 0 });
  });
  assert.equal((await listOrders({ search: " 03000000000 ", status: "confirmed", payment: "other",
    method: "cod", sort: "bad", page: -5 })).total, 0);
});

test("an ambiguous email retries with the same key, saved prices and reservation", async t => {
  process.env.RESEND_API_KEY = "test";
  process.env.ORDER_ALERT_EMAIL = "owner@example.invalid";
  const emails = [];
  let ack;
  t.mock.method(globalThis, "fetch", async (url, init) => {
    if (url.endsWith("/claim_order_alert")) {
      return Response.json({ lease: "reservation", order: {
        ...receipt, id: "order", customer_name: input.name, phone: input.phone, city: input.city,
        complete_address: input.address, total_amount: 3750, delivery_fee: 250, order_number: "TPZ-EXAMPLE",
      } });
    }
    if (url.endsWith("/finish_order_alert")) {
      ack = JSON.parse(init.body);
      return Response.json(true);
    }
    emails.push({ key: init.headers["Idempotency-Key"], body: init.body });
    if (emails.length === 1) throw Error("Simulated transport failure");
    return Response.json({ id: "mail" });
  });
  await deliverAlerts("order", 1);
  assert.equal(emails.length, 2);
  assert.deepEqual(emails[0], emails[1]);
  assert.equal(emails[0].key, "saved-TPZ-EXAMPLE");
  assert.ok(emails[0].body.includes("3,750"));
  assert.deepEqual(ack, { target: "order", reservation: "reservation", outcome: "sent" });
});

test("only authorized maintenance can process jobs or send a database warning", async t => {
  process.env.CRON_SECRET = "test-only-secret";
  process.env.RESEND_API_KEY = "test";
  process.env.ORDER_ALERT_EMAIL = "owner@example.invalid";
  const calls = [];
  t.mock.method(globalThis, "fetch", async url => {
    calls.push(url);
    if (url.endsWith("/take_request_slot")) return Response.json(true);
    if (url.endsWith("/claim_order_alert")) return Response.json(null);
    if (url.endsWith("/order_health")) return Response.json({ ready: false });
    return Response.json([]);
  });
  const probe = headers => health(new Request("http://localhost/api/health/", { headers }));
  assert.equal((await probe({ authorization: "Bearer wrong" })).status, 401);
  assert.equal(calls.length, 0);
  assert.equal((await probe({})).status, 503);
  assert.ok(!calls.some(url => url.includes("claim_order_alert") || url.includes("resend.com")));
  assert.equal((await probe({ authorization: "Bearer test-only-secret" })).status, 503);
  assert.equal(calls.filter(url => url.includes("claim_order_alert")).length, 1);
  assert.equal(calls.filter(url => url.includes("resend.com")).length, 1);
});

test("limits use separate hashed buckets and still apply during a database outage", async t => {
  process.env.VERCEL = "1";
  const headers = new Headers({ "x-vercel-forwarded-for": "192.0.2.2" });
  const buckets = new Set();
  t.mock.method(globalThis, "fetch", async (_, init) => {
    buckets.add(JSON.parse(init.body).bucket_key);
    throw Error("Database offline");
  });
  for (let i = 0; i < 8; i++) assert.equal(await allowRequest("login", headers), true);
  assert.equal(await allowRequest("login", headers), false);
  assert.equal(await allowRequest("checkout", headers), true);
  assert.equal(buckets.size, 2);
  for (const key of buckets) assert.match(key, /^[a-f0-9]{64}$/);
});
