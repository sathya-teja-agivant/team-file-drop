import { defineHandler } from "nitro";
import { getDb } from "../../utils/db";
import { must } from "../../utils/result";
import { loadRoomSummaries } from "../../utils/rooms";
import { requireUser } from "../../utils/session";

// Super Admins see every entry, Room Admins see entries for the rooms they administer,
// and Members see only the entries they caused themselves.
export default defineHandler(async (event) => {
  const user = await requireUser(event);
  const sb = await getDb();
  const adminRoomIds = new Set(
    (await loadRoomSummaries()).filter((r) => r.adminId === user.id).map((r) => r.id),
  );

  const rows = must(
    await sb
      .from("activity")
      .select("id,action,detail,created_at,file_id,room_id,actor_id,actor:users!actor_id(name),room:rooms!room_id(name)")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .limit(200),
  );

  return rows
    .filter((a) => {
      if (user.role === "super_admin") return true;
      if (user.role === "room_admin") return adminRoomIds.has(a.room_id);
      return a.actor_id === user.id;
    })
    .map((a) => ({
      id: a.id,
      action: a.action,
      detail: a.detail,
      createdAt: a.created_at,
      fileId: a.file_id,
      roomId: a.room_id,
      roomName: a.room?.name ?? null,
      actorName: a.actor?.name ?? null,
    }));
});
