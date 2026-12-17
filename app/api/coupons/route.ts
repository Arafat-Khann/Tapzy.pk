import { createHmac, randomInt, randomUUID } from "node:crypto";
import { normaliseEmail, normalisePhone, couponPattern } from "@/lib/order-input";
import { customerMailConfigured, sendPin } from "@/lib/customer-mail";
import { rpc } from "@/lib/orders";
import { allowRequest } from "@/lib/request-limit";

const fail = (error: string, status = 400) => Response.json({ error }, { status });

export async function POST(request: Request) {
  if (!await allowRequest("coupon", request.headers)) return fail("Too many attempts. Try again in 10 minutes.", 429);
  const body = await request.json().catch(() => null);
  const recipient = normaliseEmail(body?.email);
  const mobile = normalisePhone(typeof body?.phone === "string" ? body.phone : "");
  const voucher = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
  const verify = body?.action === "verify";
  if (!recipient || !mobile || !couponPattern.test(voucher) || (!verify && body?.action !== "request")) {
    return fail("Check the coupon, email and mobile number from your original order.");
  }
  if (verify && (typeof body.pin !== "string" || !/^\d{6}$/.test(body.pin))) return fail("Enter the six digits from your email.");
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || !customerMailConfigured()) return fail("Email verification is unavailable. Please try again later.", 503);
  try {
    const pin = verify ? body.pin : randomInt(1000000).toString().padStart(6,"0");
    const digest = createHmac("sha256", secret).update(["coupon", voucher, recipient, mobile, pin].join("|")).digest("hex");
    const result = await rpc<{ proof?: string; requested?: boolean } | null>("coupon_challenge", {
      voucher, recipient, mobile, digest_value: digest, verify_pin: verify,
    });
    if (verify) {
      if (!result?.proof) return fail("Incorrect or expired code. Check your email or request a new code.");
      return Response.json({ proof: result.proof });
    }
    if (!result?.requested) return fail("Check your original details and coupon expiry. Wait a minute before requesting another code.");
    if (await sendPin(recipient, pin, randomUUID()) !== "sent") return fail("We couldn't confirm email delivery. Try again in a minute.", 503);
    return Response.json({ requested: true });
  } catch {
    return fail("Couldn’t verify the coupon. Please try again.", 503);
  }
}
