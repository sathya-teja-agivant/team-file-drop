import { defineHandler } from "nitro";
import { createError, readBody } from "nitro/h3";
import { getDb } from "../../../utils/db";
import { must } from "../../../utils/result";
import { hashPassword } from "../../../utils/password";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default defineHandler(async (event) => {
  const body = await readBody<{ name?: unknown; email?: unknown; password?: unknown }>(event);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";

  if (!name || name.length > 100) {
    throw createError({ statusCode: 400, statusMessage: "Enter your name (up to 100 characters)." });
  }
  if (!EMAIL_PATTERN.test(email)) {
    throw createError({ statusCode: 400, statusMessage: "Enter a valid email address." });
  }
  if (password.length < 8) {
    throw createError({ statusCode: 400, statusMessage: "Password must be at least 8 characters." });
  }

  const sb = await getDb();
  const existing = must<{ id: number } | null>(
    await sb.from("users").select("id").eq("email", email).maybeSingle(),
  );
  if (existing) {
    throw createError({ statusCode: 409, statusMessage: "An account with this email already exists." });
  }

  must(
    await sb.from("users").insert({
      name,
      email,
      password_hash: hashPassword(password),
      role: "member",
      status: "pending",
      created_at: new Date().toISOString(),
    }),
  );

  return { message: "Your account has been created and is awaiting approval by a Super Admin." };
});
