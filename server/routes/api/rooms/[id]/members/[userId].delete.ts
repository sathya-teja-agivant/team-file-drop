import { defineHandler } from "nitro";
import { createError, getRouterParam } from "nitro/h3";
import { getDb } from "../../../../../utils/db";
import { must } from "../../../../../utils/result";
import { logActivity } from "../../../../../utils/activity";
import { getRoomAccess } from "../../../../../utils/rooms";
import { requireUser } from "../../../../../utils/session";

// Removes a person from a room. Only the Super Admin and the room's Room Admin may do this.
// The current Room Admin cannot be removed until another admin is assigned.
export default defineHandler(async (event) => {
  const actor = await requireUser(event);
  const roomId = Number(getRouterParam(event, "id"));
  const userId = Number(getRouterParam(event, "userId"));
  if (!Number.isInteger(roomId) || roomId < 1 || !Number.isInteger(userId) || userId < 1) {
    throw createError({ statusCode: 400, statusMessage: "Choose a valid room and member." });
  }

  const access = await getRoomAccess(roomId, actor);
  if (!access) throw createError({ statusCode: 404, statusMessage: "Room not found." });
  if (!access.canManage) {
    throw createError({ statusCode: 403, statusMessage: "Only the Room Admin can change this room's members." });
  }
  if (userId === access.adminId) {
    throw createError({ statusCode: 400, statusMessage: "Assign another Room Admin before removing this person." });
  }

  const sb = await getDb();
  const user = must<{ name: string } | null>(await sb.from("users").select("name").eq("id", userId).maybeSingle());
  const removed = must(
    await sb.from("memberships").delete().eq("room_id", roomId).eq("user_id", userId).select("user_id"),
  );
  if (removed.length === 0) throw createError({ statusCode: 404, statusMessage: "That person is not in this room." });

  await logActivity(actor.id, roomId, "member_remove", user?.name ?? "Removed account");
  return { ok: true };
});
