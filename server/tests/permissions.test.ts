import { randomBytes } from "node:crypto";
import { loadEnv } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

Object.assign(process.env, loadEnv("test", process.cwd(), ""));

const { getDb } = await import("../utils/db");
const { must } = await import("../utils/result");
const { getRoomAccess, addMember } = await import("../utils/rooms");
const { requireRole } = await import("../utils/session");
import type { SessionUser } from "../utils/session";

const RUN = randomBytes(4).toString("hex");
const emails: string[] = [];
const roomIds: number[] = [];

async function createUser(label: string, role: SessionUser["role"]): Promise<SessionUser> {
  const sb = await getDb();
  const email = `perm-${label}-${RUN}@example.test`;
  emails.push(email);
  const row = must<{ id: number }>(
    await sb
      .from("users")
      .insert({
        name: "Permission Tester",
        email,
        password_hash: "unused",
        role,
        status: "active",
        created_at: new Date().toISOString(),
      })
      .select("id")
      .single(),
  );
  return { id: row.id, name: "Permission Tester", email, role };
}

async function createRoom(name: string, adminId: number) {
  const sb = await getDb();
  const row = must<{ id: number }>(
    await sb
      .from("rooms")
      .insert({ name: `${name} ${RUN}`, description: "", admin_id: adminId, created_at: new Date().toISOString() })
      .select("id")
      .single(),
  );
  roomIds.push(row.id);
  return row.id;
}

afterAll(async () => {
  const sb = await getDb();
  must(await sb.from("rooms").delete().in("id", roomIds));
  must(await sb.from("users").delete().in("email", emails));
});

describe("role and membership permissions", () => {
  let superAdmin: SessionUser;
  let roomAdmin: SessionUser;
  let otherRoomAdmin: SessionUser;
  let member: SessionUser;
  let outsider: SessionUser;
  let roomId: number;
  let otherRoomId: number;

  beforeAll(async () => {
    superAdmin = await createUser("super", "super_admin");
    roomAdmin = await createUser("room-admin", "room_admin");
    otherRoomAdmin = await createUser("other-admin", "room_admin");
    member = await createUser("member", "member");
    outsider = await createUser("outsider", "member");
    roomId = await createRoom("Permission Test Room", roomAdmin.id);
    otherRoomId = await createRoom("Other Test Room", otherRoomAdmin.id);
    await addMember(roomId, member.id, roomAdmin.id);
  });

  it("refuses a Member a Super Admin or Room Admin action with 403", () => {
    expect(() => requireRole(member, ["super_admin", "room_admin"])).toThrow();
    expect(() => requireRole(member, ["super_admin"])).toThrow();
  });

  it("allows a Room Admin and the Super Admin through the role check", () => {
    expect(() => requireRole(roomAdmin, ["super_admin", "room_admin"])).not.toThrow();
    expect(() => requireRole(superAdmin, ["super_admin"])).not.toThrow();
  });

  it("lets a Room Admin manage only their own room", async () => {
    expect((await getRoomAccess(roomId, roomAdmin))?.canManage).toBe(true);
    expect((await getRoomAccess(otherRoomId, roomAdmin))?.canManage).toBe(false);
  });

  it("lets the Super Admin manage every room", async () => {
    expect((await getRoomAccess(roomId, superAdmin))?.canManage).toBe(true);
    expect((await getRoomAccess(otherRoomId, superAdmin))?.canManage).toBe(true);
  });

  it("gives a Member access to view but not to manage their room", async () => {
    const access = await getRoomAccess(roomId, member);
    expect(access?.isMember).toBe(true);
    expect(access?.canManage).toBe(false);
  });

  it("gives a non-member no membership in the room", async () => {
    expect((await getRoomAccess(roomId, outsider))?.isMember).toBe(false);
  });

  it("does not add a member twice", async () => {
    expect(await addMember(roomId, outsider.id, roomAdmin.id)).toBe(true);
    expect(await addMember(roomId, outsider.id, roomAdmin.id)).toBe(false);
  });
});
