import { NextResponse } from "next/server";
import { sendDatabaseWarning } from "@/lib/order-alert";
import { checkDatabase } from "@/lib/orders";

export const dynamic = "force-dynamic";

/**
 * Runs once a day (see vercel.json). It keeps the free Supabase project active, which pauses
 * after about a week without use, and emails the owner if orders cannot be saved.
 */
export async function GET() {
  try {
    await checkDatabase();
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Daily database check failed", error);
    await sendDatabaseWarning();
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
