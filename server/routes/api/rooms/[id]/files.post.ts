import { randomUUID } from "node:crypto";
import { defineHandler } from "nitro";
import { createError, getQuery, getRouterParam, readRawBody, setResponseStatus } from "nitro/h3";
import { getDb, bucketName } from "../../../../utils/db";
import { must } from "../../../../utils/result";
import { logActivity } from "../../../../utils/activity";
import { getRoomAccess } from "../../../../utils/rooms";
import { requireUser } from "../../../../utils/session";
import { MAX_FILE_BYTES, sanitizeFileName, sha256Hex } from "../../../../utils/files";

export default defineHandler(async (event) => {
  const user = await requireUser(event);
  const roomId = Number(getRouterParam(event, "id"));
  const access = await getRoomAccess(roomId, user);
  if (!access || !access.isMember) {
    throw createError({ statusCode: 403, statusMessage: "You must be a member of this room to upload files." });
  }

  const data = await readRawBody(event, false);
  if (!data || data.length === 0) {
    throw createError({ statusCode: 400, statusMessage: "The file is empty." });
  }
  if (data.length > MAX_FILE_BYTES) {
    throw createError({ statusCode: 413, statusMessage: "Files must be 25 MB or smaller." });
  }

  const query = getQuery(event) as { name?: string; type?: string };
  const fileName = sanitizeFileName(String(query.name ?? ""));
  const mimeType = String(query.type || "application/octet-stream").slice(0, 120);
  const sha256 = sha256Hex(data);
  const storagePath = `${roomId}/${randomUUID()}`;

  const sb = await getDb();
  must(await sb.storage.from(bucketName()).upload(storagePath, data, { contentType: mimeType }));
  let file: { id: number };
  try {
    file = must<{ id: number }>(
      await sb
        .from("files")
        .insert({
          room_id: roomId,
          name: fileName,
          size: data.length,
          mime_type: mimeType,
          sha256,
          storage_path: storagePath,
          uploader_id: user.id,
          uploaded_at: new Date().toISOString(),
        })
        .select("id")
        .single(),
    );
  } catch (error) {
    await sb.storage.from(bucketName()).remove([storagePath]);
    throw error;
  }
  await logActivity(user.id, roomId, "file_uploaded", fileName, file.id);

  setResponseStatus(event, 201);
  return { id: file.id, name: fileName, size: data.length, sha256 };
});
