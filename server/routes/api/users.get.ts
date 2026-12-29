import { defineHandler } from "nitro";
import { getDb } from "../../utils/db";
import { must } from "../../utils/result";
import { requireRole, requireUser } from "../../utils/session";

// Every account on the service, pending ones first. Only a Super Admin may list them.
export default defineHandler(async (event) => {
  requireRole(await requireUser(event), ["super_admin"]);

  const sb = await getDb();
  const rows = must(await sb.from("users").select("id,name,email,role,status,created_at"));
  return rows
    .map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      status: u.status,
      createdAt: u.created_at,
    }))
    .sort((a, b) => {
      const pending = Number(b.status === "pending") - Number(a.status === "pending");
      return pending || a.name.localeCompare(b.name);
    });
});
