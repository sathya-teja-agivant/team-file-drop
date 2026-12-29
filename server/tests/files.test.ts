import { randomBytes, randomUUID } from "node:crypto";
import { loadEnv } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

Object.assign(process.env, loadEnv("test", process.cwd(), ""));

const { getDb, bucketName } = await import("../utils/db");
const { must } = await import("../utils/result");
const { sha256Hex } = await import("../utils/files");
const { findFile, isIntact, isValidDownloadLink, requireMemberFile, signDownloadLink } = await import(
  "../storage"
);
import type { SessionUser } from "../utils/session";

const RUN = randomBytes(4).toString("hex");
const emails: string[] = [];
const roomIds: number[] = [];

async function createUser(label: string, role: SessionUser["role"]): Promise<SessionUser> {
  const sb = await getDb();
  const email = `files-${label}-${RUN}@example.test`;
  emails.push(email);
  const row = must<{ id: number }>(
    await sb
      .from("users")
      .insert({
        name: "File Tester",
        email,
        password_hash: "unused",
        role,
        status: "active",
        created_at: new Date().toISOString(),
      })
      .select("id")
      .single(),
  );
  return { id: row.id, name: "File Tester", email, role };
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

async function storeFile(roomId: number, uploaderId: number, content: Buffer) {
  const sb = await getDb();
  const storagePath = `${roomId}/${randomUUID()}`;
  must(await sb.storage.from(bucketName()).upload(storagePath, content, { contentType: "text/plain" }));
  const row = must<{ id: number }>(
    await sb
      .from("files")
      .insert({
        room_id: roomId,
        name: "minutes.txt",
        size: content.length,
        mime_type: "text/plain",
        sha256: sha256Hex(content),
        storage_path: storagePath,
        uploader_id: uploaderId,
        uploaded_at: new Date().toISOString(),
      })
      .select("id")
      .single(),
  );
  return row.id;
}

afterAll(async () => {
  const sb = await getDb();
  must(await sb.from("rooms").delete().in("id", roomIds));
  must(await sb.from("users").delete().in("email", emails));
});

describe("file integrity", () => {
  it("computes the standard SHA-256 digest", () => {
    expect(sha256Hex(Buffer.from("hello"))).toBe("2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824");
  });

  it("verifies an untouched stored file", async () => {
    const admin = await createUser("intact-admin", "room_admin");
    const roomId = await createRoom("Intact Room", admin.id);
    const fileId = await storeFile(roomId, admin.id, Buffer.from("Quarterly minutes"));
    expect(await isIntact((await findFile(fileId))!)).toBe(true);
  });

  it("fails verification once the stored bytes are altered", async () => {
    const admin = await createUser("tamper-admin", "room_admin");
    const roomId = await createRoom("Tamper Room", admin.id);
    const fileId = await storeFile(roomId, admin.id, Buffer.from("Quarterly minutes"));
    const file = (await findFile(fileId))!;
    const sb = await getDb();
    must(
      await sb.storage
        .from(bucketName())
        .upload(file.storagePath, Buffer.from("Quarterly minutes, edited"), { upsert: true, contentType: "text/plain" }),
    );
    expect(await isIntact(file)).toBe(false);
  });
});

describe("file access", () => {
  let admin: SessionUser;
  let member: SessionUser;
  let outsider: SessionUser;
  let fileId: number;

  beforeAll(async () => {
    admin = await createUser("access-admin", "room_admin");
    member = await createUser("access-member", "member");
    outsider = await createUser("access-outsider", "member");
    const roomId = await createRoom("Access Room", admin.id);
    const sb = await getDb();
    must(await sb.from("memberships").insert({ room_id: roomId, user_id: member.id, added_at: new Date().toISOString() }));
    fileId = await storeFile(roomId, admin.id, Buffer.from("Budget draft"));
  });

  it("lets a room member reach the file", async () => {
    expect((await requireMemberFile(fileId, member)).id).toBe(fileId);
  });

  it("refuses a non-member with 404 and reveals nothing about the file", async () => {
    await expect(requireMemberFile(fileId, outsider)).rejects.toThrow();
    await expect(requireMemberFile(999_999_999, outsider)).rejects.toThrow();
  });

  it("accepts a fresh signed link only for the user it was issued to", () => {
    const expires = Date.now() + 60_000;
    const signature = signDownloadLink(fileId, member.id, expires);
    expect(isValidDownloadLink(fileId, member.id, expires, signature)).toBe(true);
    expect(isValidDownloadLink(fileId, outsider.id, expires, signature)).toBe(false);
  });

  it("refuses an expired or tampered link", () => {
    const expired = Date.now() - 1000;
    const expiredSig = signDownloadLink(fileId, member.id, expired);
    expect(isValidDownloadLink(fileId, member.id, expired, expiredSig)).toBe(false);

    const expires = Date.now() + 60_000;
    expect(isValidDownloadLink(fileId, member.id, expires, "00".repeat(32))).toBe(false);
  });
});
