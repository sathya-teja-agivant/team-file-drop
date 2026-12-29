import { defineHandler } from "nitro";
import { createError, getQuery, getRouterParam, setResponseHeader } from "nitro/h3";
import { logActivity } from "../../../utils/activity";
import { sha256Hex } from "../../../utils/files";
import { requireUser } from "../../../utils/session";
import { isValidDownloadLink, readStoredFile, requireMemberFile } from "../../../storage";

export default defineHandler(async (event) => {
  const user = await requireUser(event);
  const fileId = Number(getRouterParam(event, "id"));
  const query = getQuery(event) as { expires?: string; sig?: string };
  const expires = Number(query.expires);
  if (!query.sig || !isValidDownloadLink(fileId, user.id, expires, query.sig)) {
    throw createError({ statusCode: 403, statusMessage: "This download link has expired. Request a new one." });
  }

  const file = await requireMemberFile(fileId, user);
  const content = await readStoredFile(file.storagePath);
  await logActivity(user.id, file.roomId, "download", file.name, fileId);
  setResponseHeader(event, "Content-Type", file.mimeType);
  setResponseHeader(event, "Content-Length", String(content.length));
  setResponseHeader(
    event,
    "Content-Disposition",
    `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
  );
  setResponseHeader(event, "X-Content-Type-Options", "nosniff");
  setResponseHeader(event, "Cache-Control", "private, no-store");
  setResponseHeader(event, "X-Integrity", sha256Hex(content) === file.sha256 ? "verified" : "altered");
  return content;
});
