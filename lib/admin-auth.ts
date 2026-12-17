import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

const COOKIE = "tapzypk_admin";
const MAX_AGE = 60 * 60 * 24 * 7;

/** The page stays locked unless a reasonably long password is set. */
function adminPassword() {
  const password = process.env.ADMIN_PASSWORD;
  return password && password.length >= 12 ? password : null;
}

export const isAdminConfigured = () => adminPassword() !== null;

const sign = (expires: string, password: string) => createHmac("sha256", password).update(`admin:${expires}`).digest("hex");
const same = (a: string, b: string) =>
  timingSafeEqual(createHash("sha256").update(a).digest(), createHash("sha256").update(b).digest());

export async function isAdmin() {
  const password = adminPassword();
  const value = (await cookies()).get(COOKIE)?.value ?? "";
  if (!password || !/^\d{13}\.[a-f0-9]{64}$/.test(value)) return false;
  const [expires, signature] = value.split(".");
  return Number(expires) > Date.now() && same(signature, sign(expires, password));
}

export async function signIn(attempt: string) {
  const password = adminPassword();
  if (!password || !same(attempt, password)) {
    await new Promise((resolve) => setTimeout(resolve, 1000)); // slows down guessing
    return false;
  }
  const expires = String(Date.now() + MAX_AGE * 1000);
  (await cookies()).set(COOKIE, `${expires}.${sign(expires, password)}`, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/admin",
    maxAge: MAX_AGE,
  });
  return true;
}

export async function signOut() {
  (await cookies()).set(COOKIE, "", { path: "/admin", maxAge: 0 });
}
