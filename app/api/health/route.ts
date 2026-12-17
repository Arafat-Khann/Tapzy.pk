import { NextResponse } from "next/server";
import { deliverAlerts, emailConfigured, sendDatabaseWarning } from "@/lib/order-alert";
import { checkDatabase } from "@/lib/orders";
import { allowRequest } from "@/lib/request-limit";
import { customerMailConfigured, deliverCustomerMail } from "@/lib/customer-mail";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// The public probe never runs the worker or sends email. Vercel's daily cron supplies the bearer token.
export async function GET(request: Request) {
  const auth = request.headers.get("authorization");
  const secret = process.env.CRON_SECRET;
  const scheduled = Boolean(secret && auth === `Bearer ${secret}`);
  if (auth && !scheduled) return NextResponse.json({ ok: false }, { status: 401 });
  if (!scheduled && !(await allowRequest("health", request.headers))) {
    return NextResponse.json({ ok: false }, { status: 429, headers: { "Retry-After": "60" } });
  }

  try {
    if (scheduled) await Promise.all([deliverAlerts(null, 4), deliverCustomerMail(null, 40)]);
    const health = await checkDatabase();
    const delayed = !customerMailConfigured() || !emailConfigured() || health.failed > 0 || health.overdue > 0;
    if (delayed && scheduled) await sendDatabaseWarning(true);
    return NextResponse.json({ ok: !delayed }, { status: delayed ? 503 : 200 });
  } catch {
    console.error("Order operations check failed");
    if (scheduled) await sendDatabaseWarning();
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
