import { defineHandler } from "nitro";
import { createError, getRouterParam, readBody } from "nitro/h3";
import { getDb } from "../../../utils/db";
import { must } from "../../../utils/result";
import { requireRole, requireUser } from "../../../utils/session";

const ROLES = ["super_admin", "room_admin", "member"];
const STATUSES = ["active", "deactivated"];

type Changes = { role?: unknown; status?: unknown };

// Approves, re-activates or deactivates an account, and changes its role. Only a
// Super Admin may do this. A Super Admin cannot change their own role or status.
export default defineHandler(async (event) => {
  const actor = await requireUser(event);
  requireRole(actor, ["super_admin"]);

  const id = Number(getRouterParam(event, "id"));
  if (!Number.isInteger(id) || id < 1) {
    throw createError({ statusCode: 400, statusMessage: "Choose a valid user." });
  }

  const body = await readBody<Changes>(event);
  const hasRole = body?.role !== undefined;
  const hasStatus = body?.status !== undefined;
  if (!hasRole && !hasStatus) {
    throw createError({ statusCode: 400, statusMessage: "Nothing to change." });
  }
  if (hasRole && (typeof body.role !== "string" || !ROLES.includes(body.role))) {
    throw createError({ statusCode: 400, statusMessage: "Choose a valid role." });
  }
  if (hasStatus && (typeof body.status !== "string" || !STATUSES.includes(body.status))) {
    throw createError({ statusCode: 400, statusMessage: "Choose a valid account status." });
  }

  const sb = await getDb();
  const target = must<{ id: number } | null>(await sb.from("users").select("id").eq("id", id).maybeSingle());
  if (!target) throw createError({ statusCode: 404, statusMessage: "User not found." });
  if (id === actor.id) {
    throw createError({ statusCode: 400, statusMessage: "You cannot change your own role or account status." });
  }

  const changes: { role?: string; status?: string } = {};
  if (hasRole) changes.role = body.role as string;
  if (hasStatus) changes.status = body.status as string;
  const updated = must(
    await sb.from("users").update(changes).eq("id", id).select("id,name,email,role,status,created_at"),
  )[0];

  return {
    id: updated.id,
    name: updated.name,
    email: updated.email,
    role: updated.role,
    status: updated.status,
    createdAt: updated.created_at,
  };
});
