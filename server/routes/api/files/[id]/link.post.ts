import { defineHandler } from "nitro";
import { getRouterParam } from "nitro/h3";
import { requireUser } from "../../../../utils/session";
import { LINK_TTL_MS, isIntact, requireMemberFile, signDownloadLink } from "../../../../storage";

export default defineHandler(async (event) => {
  const user = await requireUser(event);
  const fileId = Number(getRouterParam(event, "id"));
  const file = await requireMemberFile(fileId, user);
  const expires = Date.now() + LINK_TTL_MS;
  const signature = signDownloadLink(fileId, user.id, expires);
  return {
    verified: await isIntact(file),
    url: `/api/files/${fileId}?expires=${expires}&sig=${signature}`,
    expiresAt: new Date(expires).toISOString(),
  };
});
