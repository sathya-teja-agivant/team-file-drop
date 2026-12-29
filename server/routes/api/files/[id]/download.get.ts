import { defineHandler } from "nitro";
import { createError, getRouterParam } from "nitro/h3";
import { getDb } from "../../../../utils/db";
import { must } from "../../../../utils/result";
import { logActivity } from "../../../../utils/activity";
import { getRoomAccess } from "../../../../utils/rooms";
import { requireUser } from "../../../../utils/session";
import { sha256Hex } from "../../../../utils/files";
import { findFile, readStoredFile } from "../../../../storage";

export default defineHandler(async (event) => {
  const user = await requireUser(event);
  const fileId = Number(getRouterParam(event, "id"));
  const file = await findFile(fileId);
  const access = file ? await getRoomAccess(file.roomId, user) : null;
  if (!file || !access || (!access.isMember && !access.canManage)) {
    throw createError({ statusCode: 404, statusMessage: "File not found." });
  }

  const content = await readStoredFile(file.storagePath);
  const verified = sha256Hex(content) === file.sha256;
  const sb = await getDb();
  must(await sb.from("files").update({ integrity_status: verified ? "verified" : "failed" }).eq("id", fileId));
  if (!verified) {
    throw createError({
      statusCode: 409,
      statusMessage:
        "Integrity check failed: this file no longer matches its stored SHA-256 fingerprint, so the download was blocked.",
    });
  }

  await logActivity(user.id, file.roomId, "file_downloaded", file.name, fileId);
  const disposition = `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`;
  return new Response(content, {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": disposition,
      "Cache-Control": "no-store",
      "X-Integrity-Status": "verified",
      "X-Content-Type-Options": "nosniff",
    },
  });
});
