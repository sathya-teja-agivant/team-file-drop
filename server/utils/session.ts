import { createHash, randomBytes } from "node:crypto";
import type { H3Event } from "nitro/h3";
import { createError, deleteCookie, getCookie, setCookie } from "nitro/h3";
import { getDb } from "./db";
import { must } from "./result";

export const SESSION_COOKIE = "tfd_session";
const SESSION_DAYS = 7;

export type Role = "super_admin" | "room_admin" | "member";
export type SessionUser = { id: number; name: string; email: string; role: Role };

const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createSession(event: H3Event, userId: number) {
  const sb = await getDb();
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  must(
    await sb.from("sessions").insert({
      token_hash: hashToken(token),
      user_id: userId,
      expires_at: expiresAt.toISOString(),
    }),
  );
  setCookie(event, SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function endSession(event: H3Event) {
  const token = getCookie(event, SESSION_COOKIE);
  if (token) {
    const sb = await getDb();
    must(await sb.from("sessions").delete().eq("token_hash", hashToken(token)));
  }
  deleteCookie(event, SESSION_COOKIE, { path: "/" });
}

// Looks up the session on every call and only returns accounts that are still active.
export async function getSessionUser(event: H3Event): Promise<SessionUser | null> {
  const token = getCookie(event, SESSION_COOKIE);
  if (!token) return null;
  const sb = await getDb();
  const session = must<{ user_id: number } | null>(
    await sb
      .from("sessions")
      .select("user_id")
      .eq("token_hash", hashToken(token))
      .gt("expires_at", new Date().toISOString())
      .maybeSingle(),
  );
  if (!session) return null;
  return must<SessionUser | null>(
    await sb
      .from("users")
      .select("id,name,email,role")
      .eq("id", session.user_id)
      .eq("status", "active")
      .maybeSingle(),
  );
}

export async function requireUser(event: H3Event): Promise<SessionUser> {
  const user = await getSessionUser(event);
  if (!user) throw createError({ statusCode: 401, statusMessage: "Please sign in to continue." });
  return user;
}

export function requireRole(user: SessionUser, roles: Role[]) {
  if (!roles.includes(user.role)) {
    throw createError({ statusCode: 403, statusMessage: "You do not have permission to do this." });
  }
}
