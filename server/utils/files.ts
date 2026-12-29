import { createHash } from "node:crypto";

export const MAX_FILE_BYTES = 25 * 1024 * 1024;

export const sha256Hex = (data: Uint8Array) => createHash("sha256").update(data).digest("hex");

export function sanitizeFileName(raw: string) {
  const cleaned = raw.replace(/[\\/\x00-\x1f]/g, "_").trim().slice(0, 255);
  return cleaned || "file";
}
