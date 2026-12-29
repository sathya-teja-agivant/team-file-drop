import { defineHandler } from "nitro";
import { createError, readBody } from "nitro/h3";
import { getDb } from "../../../utils/db";
import { must } from "../../../utils/result";
import { verifyPassword } from "../../../utils/password";
import { createSession } from "../../../utils/session";

type UserRow = {
  id: number;
  name: string;
  email: string;
  role: string;
  status: string;
  password_hash: string;
};

export default defineHandler(async (event) => {
  const body = await readBody<{ email?: unknown; password?: unknown }>(event);
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!email || !password) {
    throw createError({ statusCode: 400, statusMessage: "Enter your email and password." });
  }

  const sb = await getDb();
  const user = must<UserRow | null>(
    await sb
      .from("users")
      .select("id,name,email,role,status,password_hash")
      .eq("email", email)
      .maybeSingle(),
  );
  if (!user || !verifyPassword(password, user.password_hash)) {
    throw createError({ statusCode: 401, statusMessage: "Email or password is incorrect." });
  }
  if (user.status === "pending") {
    throw createError({ statusCode: 403, statusMessage: "Your account is awaiting approval by a Super Admin." });
  }
  if (user.status === "deactivated") {
    throw createError({ statusCode: 403, statusMessage: "This account has been deactivated." });
  }

  await createSession(event, user.id);
  return { id: user.id, name: user.name, email: user.email, role: user.role };
});
