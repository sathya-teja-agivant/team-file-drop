import { createHash, randomBytes } from "node:crypto";
import { loadEnv } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

Object.assign(process.env, loadEnv("test", process.cwd(), ""));

const { getDb } = await import("../utils/db");
const { hashPassword, verifyPassword } = await import("../utils/password");
const { getSessionUser, requireUser, SESSION_COOKIE } = await import("../utils/session");
const { must } = await import("../utils/result");

type Event = Parameters<typeof getSessionUser>[0];

const RUN = randomBytes(4).toString("hex");
const emails: string[] = [];

function eventWithToken(token?: string) {
  const headers: Record<string, string> = token ? { cookie: `${SESSION_COOKIE}=${token}` } : {};
  return { req: new Request("http://localhost/api/test", { headers }), context: {} } as unknown as Event;
}

async function createUser(label: string, status: "pending" | "active" | "deactivated") {
  const sb = await getDb();
  const email = `auth-${label}-${RUN}@example.test`;
  emails.push(email);
  const row = must<{ id: number }>(
    await sb
      .from("users")
      .insert({
        name: "Test Person",
        email,
        password_hash: hashPassword("correct-horse-battery"),
        role: "member",
        status,
        created_at: new Date().toISOString(),
      })
      .select("id")
      .single(),
  );
  return row.id;
}

async function createSession(userId: number, expiresAt = Date.now() + 86_400_000) {
  const sb = await getDb();
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  must(
    await sb.from("sessions").insert({
      token_hash: tokenHash,
      user_id: userId,
      expires_at: new Date(expiresAt).toISOString(),
    }),
  );
  return token;
}

describe("authentication", () => {
  let activeId: number;
  let pendingId: number;
  let deactivatedId: number;

  beforeAll(async () => {
    activeId = await createUser("active", "active");
    pendingId = await createUser("pending", "pending");
    deactivatedId = await createUser("deactivated", "deactivated");
  });

  afterAll(async () => {
    const sb = await getDb();
    must(await sb.from("users").delete().in("email", emails));
  });

  it("accepts the right password and refuses a wrong one", () => {
    const stored = hashPassword("correct-horse-battery");
    expect(verifyPassword("correct-horse-battery", stored)).toBe(true);
    expect(verifyPassword("wrong-password", stored)).toBe(false);
  });

  it("gives no user for a request without a session cookie", async () => {
    expect(await getSessionUser(eventWithToken())).toBeNull();
    await expect(requireUser(eventWithToken())).rejects.toThrow();
  });

  it("gives an active account its user for a valid session", async () => {
    const token = await createSession(activeId);
    expect(await getSessionUser(eventWithToken(token))).toMatchObject({ id: activeId });
  });

  it("refuses a pending account even when it holds a session", async () => {
    const token = await createSession(pendingId);
    expect(await getSessionUser(eventWithToken(token))).toBeNull();
  });

  it("blocks a deactivated account's session", async () => {
    const token = await createSession(deactivatedId);
    expect(await getSessionUser(eventWithToken(token))).toBeNull();
  });

  it("refuses an expired session", async () => {
    const token = await createSession(activeId, Date.now() - 1000);
    expect(await getSessionUser(eventWithToken(token))).toBeNull();
  });

  it("refuses with 401 when an active session is missing", async () => {
    await expect(requireUser(eventWithToken("not-a-real-token"))).rejects.toThrow();
  });
});
