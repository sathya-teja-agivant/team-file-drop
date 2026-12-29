import { logActivity } from "./activity";
import { getDb } from "./db";
import { must } from "./result";
import type { SessionUser } from "./session";

export type RoomAccess = {
  id: number;
  adminId: number | null;
  isMember: boolean;
  canManage: boolean;
};

export type RoomSummary = {
  id: number;
  name: string;
  description: string;
  adminId: number | null;
  adminName: string | null;
  memberIds: number[];
  memberCount: number;
  fileCount: number;
};

// The Super Admin and the room's Room Admin can manage a room. Members can only see it.
export async function getRoomAccess(roomId: number, user: SessionUser): Promise<RoomAccess | null> {
  const sb = await getDb();
  const room = must<{ id: number; admin_id: number | null } | null>(
    await sb.from("rooms").select("id,admin_id").eq("id", roomId).maybeSingle(),
  );
  if (!room) return null;
  const membership = must<{ room_id: number } | null>(
    await sb.from("memberships").select("room_id").eq("room_id", roomId).eq("user_id", user.id).maybeSingle(),
  );
  return {
    id: room.id,
    adminId: room.admin_id,
    isMember: membership !== null,
    canManage: user.role === "super_admin" || room.admin_id === user.id,
  };
}

export async function loadRoomSummaries(): Promise<RoomSummary[]> {
  const sb = await getDb();
  const rooms = must(await sb.from("rooms").select("id,name,description,admin_id,admin:users!admin_id(name)"));
  const memberships = must(await sb.from("memberships").select("room_id,user_id"));
  const files = must(await sb.from("files").select("room_id"));
  return rooms.map((room) => {
    const memberIds = memberships.filter((m) => m.room_id === room.id).map((m) => m.user_id as number);
    return {
      id: room.id,
      name: room.name,
      description: room.description,
      adminId: room.admin_id,
      adminName: room.admin?.name ?? null,
      memberIds,
      memberCount: memberIds.length,
      fileCount: files.filter((f) => f.room_id === room.id).length,
    };
  });
}

// Adds an active account to a room and logs it. Returns false if they were already in it.
export async function addMember(roomId: number, userId: number, actorId: number) {
  const sb = await getDb();
  const existing = must<{ room_id: number } | null>(
    await sb.from("memberships").select("room_id").eq("room_id", roomId).eq("user_id", userId).maybeSingle(),
  );
  if (existing) return false;
  must(await sb.from("memberships").insert({ room_id: roomId, user_id: userId, added_at: new Date().toISOString() }));
  const user = must<{ name: string } | null>(await sb.from("users").select("name").eq("id", userId).maybeSingle());
  await logActivity(actorId, roomId, "member_add", user?.name ?? "");
  return true;
}
