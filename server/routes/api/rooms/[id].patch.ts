import { defineHandler } from "nitro";
import { createError, getRouterParam, readBody } from "nitro/h3";
import { getDb } from "../../../utils/db";
import { must } from "../../../utils/result";
import { addMember } from "../../../utils/rooms";
import { requireRole, requireUser } from "../../../utils/session";

// Assigns a Room Admin to a room. Only a Super Admin may do this. The new admin is also
// added as a member so they can see the room's files.
export default defineHandler(async (event) => {
  const actor = await requireUser(event);
  requireRole(actor, ["super_admin"]);

  const id = Number(getRouterParam(event, "id"));
  if (!Number.isInteger(id) || id < 1) {
    throw createError({ statusCode: 400, statusMessage: "Choose a valid room." });
  }
  const sb = await getDb();
  const room = must<{ id: number } | null>(await sb.from("rooms").select("id").eq("id", id).maybeSingle());
  if (!room) throw createError({ statusCode: 404, statusMessage: "Room not found." });

  const body = await readBody<{ adminId?: unknown }>(event);
  const adminId = Number(body?.adminId);
  const admin = Number.isInteger(adminId)
    ? must<{ id: number } | null>(
        await sb
          .from("users")
          .select("id")
          .eq("id", adminId)
          .eq("role", "room_admin")
          .eq("status", "active")
          .maybeSingle(),
      )
    : null;
  if (!admin) throw createError({ statusCode: 400, statusMessage: "Choose an active Room Admin." });

  must(await sb.from("rooms").update({ admin_id: admin.id }).eq("id", id));
  await addMember(id, admin.id, actor.id);

  return { id, adminId: admin.id };
});
