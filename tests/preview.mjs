// Standalone, loopback-only review environment. All sample orders disappear on exit.
import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { createRequire } from "node:module";

import { localDatabase, sql, insertOrder, sample, rest } from "./database.mjs";

const host = "127.0.0.1";
const built = process.argv.includes("--built");
const port = process.env.PREVIEW_PORT || (built ? "3001" : "3000");
const inbox = new Map();
const secret = randomUUID();
const password = randomBytes(12).toString("base64url");
const db = await localDatabase();
await db.exec(await sql("setup.sql"));
// Fictional orders span two pages so filters and pagination can be reviewed locally.
const customers = [
  ["Ayesha Khan", "Lahore", "pending"], ["Hamza Ali", "Karachi", "confirmed"],
  ["Zainab Malik", "Islamabad", "processing"], ["Bilal Ahmed", "Lahore", "shipped"],
  ["Sara Iqbal", "Multan", "completed"], ["Ahmed Raza", "Rawalpindi", "pending"],
  ["Mariam Shah", "Karachi", "cancelled"], ["Omar Saeed", "Peshawar", "completed"],
  ["Hassan Mir", "Quetta", "shipped"], ["Iqra Noor", "Lahore", "pending"],
  ["Danish Aziz", "Sialkot", "confirmed"], ["Farah Hussain", "Islamabad", "completed"],
  ["Ali Hassan", "Karachi", "pending"], ["Amina Haider", "Faisalabad", "completed"],
  ["Usman Aslam", "Lahore", "shipped"], ["Hira Siddiqui", "Hyderabad", "completed"],
];
for (const [i, [name, city, status]] of customers.entries()) {
  const pack = i % 3 + 1;
  const price = [2000,3500,5000][pack-1];
  const delivery = price < 5000 ? 300 : 0;
  const cod = i % 2 === 1 && i !== 9;
  const [row] = await insertOrder(db, {
    ...sample(), customer_name: name, city, phone: "030000000" + String(i).padStart(2, "0"),
    email: i === 4 ? "demo@example.test" : "sample" + i + "@example.test",
    items: [{ sku: "review-" + pack, name: "Google Review Card", pack: pack === 1 ? "1 card" : pack + " cards", qty: 1, price, total: price }],
    subtotal: price, total_amount: price + delivery, delivery_fee: delivery,
    payment_method: cod ? "cod" : "bank_transfer", payment_status: cod ? "pending" : "pending_verification",
    customer_notes: i % 3 === 0 ? "Please call before delivery." : null,
  });
  if (status !== "pending") {
    await db.query("update public.orders set order_status=$1, payment_status=$2 where id=$3",
      [status, status === "cancelled" ? "failed" : cod && status !== "completed" ? "pending" : "paid", row.id]);
  }
  await db.query("update public.orders set created_at=created_at-$1*interval '5 hours' where id=$2", [i, row.id]);
  await db.query("update public.order_history set changed_at=changed_at-$1*interval '5 hours' where order_id=$2", [i, row.id]);
  // Request through the receipt before advancing the clock for the sample orders.
  if ([4,7,11].includes(i)) {
    await db.query("select public.request_order_offer($1,$2)", [row.confirmation_token, row.order_number]);
    const age = i === 4 ? 10 : 14;
    await db.query("update public.orders set created_at=now()-$1*interval '1 day' where id=$2", [age, row.id]);
    await db.query("update public.order_history set changed_at=now()-$1*interval '1 day' where order_id=$2 and previous_order_status is null", [age, row.id]);
    await db.query("update public.order_history set changed_at=now()-$1*interval '1 day' where order_id=$2 and previous_order_status is not null", [age-4, row.id]);
    await db.query("update tapzy_private.customer_mail set requested_at=now()-$1*interval '1 day', due_at=now()-$1*interval '1 day'+interval '240 hours' where order_id=$2 and kind='offer'", [age, row.id]);
    if (i !== 4) await db.query("update tapzy_private.customer_mail set sent_at=now()-interval '4 days' where order_id=$1", [row.id]);
  } else {
    await db.query("update tapzy_private.customer_mail set sent_at=now() where order_id=$1",[row.id]);
  }
}
await db.exec("update tapzy_private.order_alerts set sent_at=now()");
await db.exec("set role service_role");

const database = createServer(async (request, response) => {
  function send(body, status = 200) {
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(body));
  }
  if (request.headers.apikey !== secret) return send({}, 403);
  try {
    const url = new URL(request.url, "http://" + host);
    let body = "";
    request.setEncoding("utf8");
    for await (const chunk of request) body += chunk;
    if (url.pathname === "/inbox") {
      if (request.method === "POST") {
        const key = request.headers["idempotency-key"];
        if (!inbox.has(key)) inbox.set(key, JSON.parse(body));
        return send({ ok: true });
      }
      return send([...inbox.values()].reverse());
    }
    send(await rest(db, request.method, url, JSON.parse(body || "{}")));
  } catch (error) {
    send({ code: error.code }, 400);
  }
});

database.listen(0, host, () => {
  const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
  const site = spawn(process.execPath, [next, built ? "start" : "dev", "--hostname", host, "--port", port], {
    stdio: "inherit",
    env: {
      ...process.env,
      SUPABASE_URL: `http://${host}:${database.address().port}`,
      SUPABASE_SERVICE_ROLE_KEY: secret,
      TAPZY_PREVIEW_URL: `http://${host}:${port}`,
      ADMIN_PASSWORD: password,
      CRON_SECRET: randomUUID(),
      RESEND_API_KEY: "",
      ORDER_ALERT_EMAIL: "owner@example.test",
      META_CONVERSIONS_API_TOKEN: "",
      NEXT_PUBLIC_META_PIXEL_ID: "",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  });
  console.log("Local sample orders only. Use fictitious details. External links and payment details are real.");
  console.log("Temporary admin password", password);
  site.once("exit", code => {
    database.close();
    void db.close();
    process.exitCode = code ?? 0;
  });
});
