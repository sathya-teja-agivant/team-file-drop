import { getDb } from "./db";
import { must } from "./result";

export async function logActivity(
  actorId: number,
  roomId: number,
  action: string,
  detail: string,
  fileId: number | null = null,
) {
  const sb = await getDb();
  must(
    await sb.from("activity").insert({
      actor_id: actorId,
      room_id: roomId,
      file_id: fileId,
      action,
      detail,
      created_at: new Date().toISOString(),
    }),
  );
}
