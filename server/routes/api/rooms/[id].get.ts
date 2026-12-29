import { defineHandler } from "nitro";
import { createError, getRouterParam } from "nitro/h3";
import { getDb } from "../../../utils/db";
import { must } from "../../../utils/result";
import { getRoomAccess } from "../../../utils/rooms";
import { requireUser } from "../../../utils/session";

// One room with its members. Only the room's members, its Room Admin and the Super Admin
// may open it. Candidates for adding are sent only to people who can manage the room.
export default defineHandler(async (event) => {
  const user = await requireUser(event);
  const id = Number(getRouterParam(event, "id"));
  if (!Number.isInteger(id) || id < 1) {
    throw createError({ statusCode: 400, statusMessage: "Choose a valid room." });
  }

  const access = await getRoomAccess(id, user);
  if (!access) throw createError({ statusCode: 404, statusMessage: "Room not found." });
  if (!access.canManage && !access.isMember) {
    throw createError({ statusCode: 403, statusMessage: "You do not have access to this room." });
  }

  const sb = await getDb();
  const room = must<{
    id: number;
    name: string;
    description: string;
    admin_id: number | null;
    created_at: string;
    admin: { name: string } | null;
  }>(
    await sb
      .from("rooms")
      .select("id,name,description,admin_id,created_at,admin:users!admin_id(name)")
      .eq("id", id)
      .single(),
  );

  const memberRows = must(
    await sb
      .from("memberships")
      .select("added_at,user:users!user_id(id,name,email,role)")
      .eq("room_id", id),
  );
  const members = memberRows
    .map((m) => ({
      id: m.user.id,
      name: m.user.name,
      email: m.user.email,
      role: m.user.role,
      addedAt: m.added_at,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  let candidates: { id: number; name: string; email: string; role: string }[] = [];
  if (access.canManage) {
    const memberIds = new Set(members.map((m) => m.id));
    const active = must(await sb.from("users").select("id,name,email,role").eq("status", "active"));
    candidates = active
      .filter((u) => !memberIds.has(u.id))
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  return {
    id: room.id,
    name: room.name,
    description: room.description,
    adminId: room.admin_id,
    adminName: room.admin?.name ?? null,
    createdAt: room.created_at,
    canManage: access.canManage,
    members,
    candidates,
  };
});
