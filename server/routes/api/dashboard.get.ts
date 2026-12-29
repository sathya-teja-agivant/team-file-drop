import { defineHandler } from "nitro";
import { getDb } from "../../utils/db";
import { must } from "../../utils/result";
import { loadRoomSummaries } from "../../utils/rooms";
import { requireUser } from "../../utils/session";

// Rooms a person can see: every room for a Super Admin, the rooms they administer
// for a Room Admin, and the rooms they belong to.
export default defineHandler(async (event) => {
  const user = await requireUser(event);
  const sb = await getDb();
  const all = await loadRoomSummaries();
  const visible = all.filter(
    (r) => user.role === "super_admin" || r.adminId === user.id || r.memberIds.includes(user.id),
  );
  const roomIds = new Set(visible.map((r) => r.id));

  const files = must(
    await sb
      .from("files")
      .select("id,name,size,uploaded_at,room_id,uploader:users!uploader_id(name),room:rooms!room_id(name)")
      .order("uploaded_at", { ascending: false })
      .order("id", { ascending: false }),
  ).filter((f) => roomIds.has(f.room_id));

  const memberIds = new Set(visible.flatMap((r) => r.memberIds));
  const totals = {
    roomCount: visible.length,
    fileCount: files.length,
    totalBytes: files.reduce((sum, f) => sum + Number(f.size), 0),
    memberCount: memberIds.size,
  };

  const recentFiles = files.slice(0, 5).map((f) => ({
    id: f.id,
    name: f.name,
    size: f.size,
    uploadedAt: f.uploaded_at,
    roomId: f.room_id,
    roomName: f.room?.name ?? null,
    uploaderName: f.uploader?.name ?? null,
  }));

  // Members only see their own activity; admins see activity in the rooms they can access.
  const activity = must(
    await sb
      .from("activity")
      .select("id,action,detail,created_at,file_id,room_id,actor_id,actor:users!actor_id(name),room:rooms!room_id(name)")
      .order("created_at", { ascending: false })
      .order("id", { ascending: false }),
  ).filter((a) => {
    if (user.role === "super_admin") return true;
    if (user.role === "room_admin") return roomIds.has(a.room_id);
    return a.actor_id === user.id;
  });

  const recentActivity = activity.slice(0, 5).map((a) => ({
    id: a.id,
    action: a.action,
    detail: a.detail,
    createdAt: a.created_at,
    fileId: a.file_id,
    roomName: a.room?.name ?? null,
    actorName: a.actor?.name ?? null,
  }));

  const rooms = visible.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    adminId: r.adminId,
    adminName: r.adminName,
    memberCount: r.memberCount,
    fileCount: r.fileCount,
  }));
  rooms.sort((a, b) => a.name.localeCompare(b.name));

  return { totals, rooms, recentFiles, recentActivity };
});
