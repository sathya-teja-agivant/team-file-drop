import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { createError } from "nitro/h3";
import { bucketName, getDb } from "./utils/db";
import { sha256Hex } from "./utils/files";
import { must } from "./utils/result";
import { getRoomAccess } from "./utils/rooms";
import type { SessionUser } from "./utils/session";

// File bytes live in the private Supabase Storage bucket. They are only ever returned by
// API routes that check the session and room membership first.
export const LINK_TTL_MS = 60_000;

// Random per server process. Links are short-lived, so a restart simply
// means a new link has to be requested.
const LINK_KEY = randomBytes(32);

export type FileRow = {
  id: number;
  roomId: number;
  name: string;
  size: number;
  mimeType: string;
  sha256: string;
  uploaderId: number | null;
  storagePath: string;
};

export async function findFile(fileId: number): Promise<FileRow | null> {
  const sb = await getDb();
  const row = must<{
    id: number;
    room_id: number;
    name: string;
    size: number;
    mime_type: string;
    sha256: string;
    uploader_id: number | null;
    storage_path: string;
  } | null>(await sb.from("files").select("*").eq("id", fileId).maybeSingle());
  if (!row) return null;
  return {
    id: row.id,
    roomId: row.room_id,
    name: row.name,
    size: row.size,
    mimeType: row.mime_type,
    sha256: row.sha256,
    uploaderId: row.uploader_id,
    storagePath: row.storage_path,
  };
}

export async function readStoredFile(storagePath: string): Promise<Uint8Array> {
  const sb = await getDb();
  const blob = must(await sb.storage.from(bucketName()).download(storagePath));
  return new Uint8Array(await blob.arrayBuffer());
}

export async function isIntact(file: FileRow) {
  return sha256Hex(await readStoredFile(file.storagePath)) === file.sha256;
}

function linkSignature(fileId: number, userId: number, expires: number) {
  return createHmac("sha256", LINK_KEY).update(`${fileId}.${userId}.${expires}`).digest("hex");
}

export function signDownloadLink(fileId: number, userId: number, expires: number) {
  return linkSignature(fileId, userId, expires);
}

export function isValidDownloadLink(fileId: number, userId: number, expires: number, signature: string) {
  if (!Number.isFinite(expires) || Date.now() > expires) return false;
  const expected = Buffer.from(linkSignature(fileId, userId, expires));
  const given = Buffer.from(signature);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

// Only members of the file's room can see it. Everyone else gets the same
// "not found" answer as for a file that does not exist.
export async function requireMemberFile(fileId: number, user: SessionUser) {
  const file = await findFile(fileId);
  const access = file ? await getRoomAccess(file.roomId, user) : null;
  if (!file || !access?.isMember) {
    throw createError({ statusCode: 404, statusMessage: "File not found." });
  }
  return file;
}
