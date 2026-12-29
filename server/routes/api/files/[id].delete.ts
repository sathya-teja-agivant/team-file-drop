import { defineHandler } from "nitro";
import { createError, getRouterParam } from "nitro/h3";
import { getDb, bucketName } from "../../../utils/db";
import { must } from "../../../utils/result";
import { logActivity } from "../../../utils/activity";
import { getRoomAccess } from "../../../utils/rooms";
import { requireUser } from "../../../utils/session";
import { findFile } from "../../../storage";

export default defineHandler(async (event) => {
  const user = await requireUser(event);
  const fileId = Number(getRouterParam(event, "id"));
  const file = await findFile(fileId);
  const access = file ? await getRoomAccess(file.roomId, user) : null;
  if (!file || !access || (!access.isMember && !access.canManage)) {
    throw createError({ statusCode: 404, statusMessage: "File not found." });
  }
  if (!access.canManage && file.uploaderId !== user.id) {
    throw createError({ statusCode: 403, statusMessage: "Only the uploader or the Room Admin can delete this file." });
  }

  const sb = await getDb();
  must(await sb.storage.from(bucketName()).remove([file.storagePath]));
  must(await sb.from("files").delete().eq("id", fileId));
  await logActivity(user.id, file.roomId, "file_deleted", file.name);
  return { ok: true };
});
