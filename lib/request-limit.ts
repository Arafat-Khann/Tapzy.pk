import "server-only";
import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { rpc } from "./orders";

const rules = {
  login: { max: 8, seconds: 600 },
  checkout: { max: 20, seconds: 60 },
  coupon: { max: 12, seconds: 600 },
  health: { max: 30, seconds: 60 },
};
const fallback = new Map<string, { until: number; hits: number }>();

/** Outside Vercel, share a bucket instead of trusting arbitrary proxy headers. */
export async function allowRequest(scope: keyof typeof rules, headers: Pick<Headers, "get">) {
  const { max, seconds } = rules[scope];
  const address = process.env.VERCEL === "1" ? headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() : null;
  const identity = address && isIP(address) ? address : "shared";
  const key = createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY || "local").update(scope + ":" + identity).digest("hex");
  try {
    return await rpc<boolean>("take_request_slot", { bucket_key: key, max_hits: max, window_seconds: seconds }, 1500);
  } catch {
    // A database outage must not prevent the checkout recovery flow.
    const now = Date.now();
    for (const [id, entry] of fallback) if (entry.until <= now) fallback.delete(id);
    if (!fallback.has(key) && fallback.size >= 10000) return false;
    const entry = fallback.get(key) ?? { until: now + seconds * 1000, hits: 0 };
    fallback.set(key, entry);
    return ++entry.hits <= max;
  }
}
