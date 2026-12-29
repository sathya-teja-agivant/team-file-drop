import { defineHandler } from "nitro";
import { loadRoomSummaries } from "../../utils/rooms";
import { requireUser } from "../../utils/session";

// Rooms the person can see: every room for a Super Admin, the rooms they administer,
// and the rooms they belong to.
export default defineHandler(async (event) => {
  const user = await requireUser(event);
  const isSuper = user.role === "super_admin";

  return (await loadRoomSummaries())
    .filter((r) => isSuper || r.adminId === user.id || r.memberIds.includes(user.id))
    .map((r) => ({
      id: r.id,
      name: r.name,
      description: r.description,
      adminId: r.adminId,
      adminName: r.adminName,
      memberCount: r.memberCount,
      fileCount: r.fileCount,
      canManage: isSuper || r.adminId === user.id,
      isAdmin: r.adminId === user.id,
      isMember: r.memberIds.includes(user.id),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
});
