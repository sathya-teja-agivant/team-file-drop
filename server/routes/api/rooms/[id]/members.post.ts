import { defineHandler } from "nitro";
import { createError, getRouterParam, readBody } from "nitro/h3";
import { getDb } from "../../../../utils/db";
import { must } from "../../../../utils/result";
import { addMember, getRoomAccess } from "../../../../utils/rooms";
import { requireUser } from "../../../../utils/session";

// Adds an approved person to a room. Only the Super Admin and the room's Room Admin may do this.
export default defineHandler(async (event) => {
  const actor = await requireUser(event);
  const roomId = Number(getRouterParam(event, "id"));
  if (!Number.isInteger(roomId) || roomId < 1) {
    throw createError({ statusCode: 400, statusMessage: "Choose a valid room." });
  }

  const access = await getRoomAccess(roomId, actor);
  if (!access) throw createError({ statusCode: 404, statusMessage: "Room not found." });
  if (!access.canManage) {
    throw createError({ statusCode: 403, statusMessage: "Only the Room Admin can change this room's members." });
  }

  const body = await readBody<{ userId?: unknown }>(event);
  const userId = Number(body?.userId);
  const sb = await getDb();
  const target = Number.isInteger(userId)
    ? must<{ id: number } | null>(
        await sb.from("users").select("id").eq("id", userId).eq("status", "active").maybeSingle(),
      )
    : null;
  if (!target) throw createError({ statusCode: 400, statusMessage: "Only approved, active accounts can be added." });

  if (!(await addMember(roomId, target.id, actor.id))) {
    throw createError({ statusCode: 409, statusMessage: "That person is already in this room." });
  }
  return { ok: true };
});
