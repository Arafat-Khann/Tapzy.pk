import "server-only";
import { SITE } from "./site";

export type Outcome = "sent" | "rejected" | "unknown";
export type Mail = { to: string; subject: string; text: string; html?: string };
export const localMail = () => Boolean(process.env.TAPZY_PREVIEW_URL && !process.env.VERCEL &&
  /^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.TAPZY_PREVIEW_URL) &&
  /^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.SUPABASE_URL ?? ""));

export async function previewInbox(init?: RequestInit) {
  if (!localMail()) throw Error("Local inbox unavailable");
  return fetch(process.env.SUPABASE_URL + "/inbox", {
    ...init, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(5000),
    headers: { ...init?.headers, apikey: process.env.SUPABASE_SERVICE_ROLE_KEY! },
  });
}

export async function sendMail(message: Mail, key: string): Promise<Outcome> {
  const { to, subject, text, html } = message;
  const secret = process.env.RESEND_API_KEY?.trim();
  const headers = { "Content-Type": "application/json", "Idempotency-Key": key };
  try {
    if (process.env.TAPZY_PREVIEW_URL) {
      const preview = await previewInbox({ method: "POST", headers, body: JSON.stringify(message) });
      return preview.ok ? "sent" : "rejected";
    }
    if (!secret || !to) return "rejected";
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST", signal: AbortSignal.timeout(5000),
      headers: { ...headers, Authorization: `Bearer ${secret}` },
      body: JSON.stringify({
        from: process.env.ORDER_FROM_EMAIL?.trim() || `${SITE.name} Orders <onboarding@resend.dev>`,
        to: [to], subject: subject.replace(/[\r\n]+/g, " "), text, html,
      }),
    });
    if (response.ok) return "sent";
    console.error("Email provider rejected request", response.status);
    return [429, 422, 403].includes(response.status) ? "rejected" : "unknown";
  } catch {
    console.error("Email delivery could not be confirmed");
    return "unknown";
  }
}
