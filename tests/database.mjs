import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { pgcrypto } from "@electric-sql/pglite/contrib/pgcrypto";

export const sql = file => readFile(new URL("../supabase/" + file, import.meta.url), "utf8");

export async function localDatabase() {
  const db = new PGlite({ extensions: { pgcrypto } });
  await db.exec("create role service_role bypassrls; create role anon; create role authenticated;");
  return db;
}

const fields = [
  "customer_name", "phone", "city", "complete_address", "items", "setup", "google_review_url",
  "subtotal", "delivery_fee", "total_amount", "payment_method", "payment_status", "order_status",
  "customer_notes", "confirmation_token", "idempotency_key", "email",
  "coupon_code", "coupon_proof", "discount_amount",
];

export async function insertOrder(db, input) {
  const { rows } = await db.query(`
    insert into public.orders as o (${fields.join(",")})
    select ${fields.join(",")} from jsonb_populate_record(null::public.orders, $1::jsonb)
    on conflict (idempotency_key) do nothing returning to_jsonb(o) as data`, [JSON.stringify(input)]);
  return rows.map(row => row.data);
}

export const sample = () => ({
  email: "customer@example.test", discount_amount: 0,
  customer_name: "Demo New", phone: "03000000000", city: "Islamabad", complete_address: "Sample address",
  items: [{ sku: "review-1", name: "Google Review Card", pack: "1 card", qty: 1, price: 2000, total: 2000 }],
  setup: { google: "Demo Cafe" }, payment_method: "bank_transfer", order_status: "pending",
  payment_status: "pending_verification", subtotal: 2000, total_amount: 2300, delivery_fee: 300,
  idempotency_key: crypto.randomUUID(), confirmation_token: crypto.randomUUID(),
});

// Minimal adapter for the REST calls made by the app, using real triggers and database functions.
export async function rest(db, method, url, body) {
  const query = url.searchParams;
  if (url.pathname.startsWith("/rest/v1/rpc/") && method === "POST") {
    const functions = {
      order_receipt: ["order_receipt($1)", [body.receipt_token]],
      request_order_offer: ["request_order_offer($1,$2)", [body.receipt_token,body.expected_number]],
      claim_customer_mail: ["claim_customer_mail($1)", [body.preferred]],
      finish_customer_mail: ["finish_customer_mail($1,$2,$3)", [body.mail_id,body.reservation,body.outcome]],
      coupon_challenge: ["coupon_challenge($1,$2,$3,$4,$5)", [body.voucher,body.recipient,body.mobile,body.digest_value,body.verify_pin]],
      unsubscribe_offer: ["unsubscribe_offer($1)", [body.mail_id]],
      coupon_report: ["coupon_report($1)", [body.requested_page]],
      admin_orders: ["admin_orders($1,$2,$3,$4,$5,$6)", [body.search_text, body.order_filter, body.payment_filter,
        body.method_filter, body.sort_by, body.requested_page]],
      order_health: ["order_health()", []],
      take_request_slot: ["take_request_slot($1,$2,$3)", [body.bucket_key, body.max_hits, body.window_seconds]],
      claim_order_alert: ["claim_order_alert($1)", [body.preferred]],
      finish_order_alert: ["finish_order_alert($1,$2,$3)", [body.target, body.reservation, body.outcome]],
    };
    const name = url.pathname.split("/").pop();
    if (!Object.hasOwn(functions, name)) throw Error("Unsupported RPC");
    const [call, args] = functions[name];
    return (await db.query("select public." + call + " as data", args)).rows[0].data;
  }
  if (url.pathname !== "/rest/v1/orders") throw Error("Unsupported table");
  if (method === "POST") return insertOrder(db, body);
  const eq = key => query.get(key)?.slice(3) ?? null;
  if (method === "PATCH") {
    return (await db.query(`update public.orders set order_status=$1,payment_status=$2
      where id=$3 and updated_at=$4 returning id`,
    [body.order_status, body.payment_status, eq("id"), eq("updated_at")])).rows;
  }
  const { rows } = await db.query(`
    select to_jsonb(o) || jsonb_build_object('order_history',
      (select jsonb_agg(h order by h.changed_at desc) from public.order_history h where h.order_id=o.id)) as data
    from public.orders o where ($1::uuid is null or o.idempotency_key=$1)
    and ($2::text is null or o.confirmation_token=$2)
    and ($3::text is null or o.order_status=$3)
    order by o.created_at desc limit $4`, [eq("idempotency_key"),eq("confirmation_token"),eq("order_status"),query.get("limit") ?? 200]);
  return rows.map(row => row.data);
}
