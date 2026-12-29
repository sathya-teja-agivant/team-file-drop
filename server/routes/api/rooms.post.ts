import { defineHandler } from "nitro";
import { createError, readBody } from "nitro/h3";
import { getDb } from "../../utils/db";
import { must } from "../../utils/result";
import { addMember } from "../../utils/rooms";
import { requireRole, requireUser } from "../../utils/session";

type NewRoom = { name?: unknown; description?: unknown; adminId?: unknown };

// Creates a project room. Only a Super Admin may create rooms and name its Room Admin.
export default defineHandler(async (event) => {
  const actor = await requireUser(event);
  requireRole(actor, ["super_admin"]);

  const body = await readBody<NewRoom>(event);
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const description = typeof body?.description === "string" ? body.description.trim() : "";
  if (!name) throw createError({ statusCode: 400, statusMessage: "Give the room a name." });
  if (name.length > 80) throw createError({ statusCode: 400, statusMessage: "Room names can be up to 80 characters." });
  if (description.length > 280) {
    throw createError({ statusCode: 400, statusMessage: "Descriptions can be up to 280 characters." });
  }

  const sb = await getDb();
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
  if (!admin) throw createError({ statusCode: 400, statusMessage: "Choose an active Room Admin for this room." });

  const room = must<{ id: number }>(
    await sb
      .from("rooms")
      .insert({ name, description, admin_id: admin.id, created_at: new Date().toISOString() })
      .select("id")
      .single(),
  );
  await addMember(room.id, admin.id, actor.id);

  return { id: room.id };
});
