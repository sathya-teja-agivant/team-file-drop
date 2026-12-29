import { defineHandler } from "nitro";
import { endSession } from "../../../utils/session";

export default defineHandler(async (event) => {
  await endSession(event);
  return { ok: true };
});
