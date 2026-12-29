import { defineHandler } from "nitro";
import { createError, getRouterParam } from "nitro/h3";
import { getDb } from "../../../../utils/db";
import { must } from "../../../../utils/result";
import { getRoomAccess } from "../../../../utils/rooms";
import { requireUser } from "../../../../utils/session";

export default defineHandler(async (event) => {
  const user = await requireUser(event);
  const roomId = Number(getRouterParam(event, "id"));
  const access = await getRoomAccess(roomId, user);
  if (!access || (!access.isMember && !access.canManage)) {
    throw createError({ statusCode: 404, statusMessage: "Room not found." });
  }

  const rows = must(
    await (await getDb())
      .from("files")
      .select("id,name,size,mime_type,sha256,integrity_status,uploaded_at,uploader_id,uploader:users!uploader_id(name)")
      .eq("room_id", roomId)
      .order("uploaded_at", { ascending: false })
      .order("id", { ascending: false }),
  );

  const files = rows.map((f) => ({
    id: f.id,
    name: f.name,
    size: f.size,
    mimeType: f.mime_type,
    sha256: f.sha256,
    integrityStatus: f.integrity_status,
    uploadedAt: f.uploaded_at,
    uploaderId: f.uploader_id,
    uploaderName: f.uploader?.name ?? null,
  }));
  return { files, isMember: access.isMember, canManage: access.canManage, currentUserId: user.id };
});
