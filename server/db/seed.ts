import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { hashPassword } from "../utils/password";
import { must } from "../utils/result";
import { sha256Hex } from "../utils/files";

const SAMPLE_PASSWORD = "TeamDrop-2025!";

const USERS = [
  { name: "Alex Morgan", email: "alex.morgan@example.com", role: "super_admin", status: "active" },
  { name: "Priya Nair", email: "priya.nair@example.com", role: "room_admin", status: "active" },
  { name: "Marco Rossi", email: "marco.rossi@example.com", role: "room_admin", status: "active" },
  { name: "Sam Okafor", email: "sam.okafor@example.com", role: "member", status: "active" },
  { name: "Lena Fischer", email: "lena.fischer@example.com", role: "member", status: "active" },
  { name: "Jun Park", email: "jun.park@example.com", role: "member", status: "active" },
  { name: "Chloe Dubois", email: "chloe.dubois@example.com", role: "member", status: "active" },
  { name: "Ravi Shah", email: "ravi.shah@example.com", role: "member", status: "pending" },
  { name: "Owen Brooks", email: "owen.brooks@example.com", role: "member", status: "deactivated" },
];

const ROOMS = [
  {
    name: "Website Redesign",
    description: "Marketing site refresh for the spring campaign.",
    admin: "priya.nair@example.com",
    members: ["priya.nair@example.com", "sam.okafor@example.com", "lena.fischer@example.com", "jun.park@example.com"],
  },
  {
    name: "Q3 Finance Review",
    description: "Quarterly budget, forecasts and vendor invoices.",
    admin: "marco.rossi@example.com",
    members: ["marco.rossi@example.com", "chloe.dubois@example.com", "lena.fischer@example.com"],
  },
  {
    name: "Mobile App Launch",
    description: "Beta testing and store release for the new app.",
    admin: "priya.nair@example.com",
    members: [
      "priya.nair@example.com",
      "sam.okafor@example.com",
      "lena.fischer@example.com",
      "jun.park@example.com",
      "chloe.dubois@example.com",
    ],
  },
];

const FILES = [
  { room: 0, name: "homepage-wireframes.md", mime: "text/markdown", uploader: "priya.nair@example.com", content: "# Homepage wireframes\n\nHero, proof points, pricing teaser, footer.\n" },
  { room: 0, name: "brand-colour-notes.txt", mime: "text/plain", uploader: "sam.okafor@example.com", content: "Primary indigo for actions. Warm grey for body copy.\n" },
  { room: 0, name: "content-inventory.csv", mime: "text/csv", uploader: "lena.fischer@example.com", content: "page,owner,status\nHome,Priya,draft\nPricing,Lena,review\n" },
  { room: 0, name: "launch-checklist.txt", mime: "text/plain", uploader: "priya.nair@example.com", content: "1. Legal copy approved\n2. Analytics tags tested\n3. Redirects mapped\n" },
  { room: 1, name: "q3-budget-summary.csv", mime: "text/csv", uploader: "marco.rossi@example.com", content: "department,budget,spent\nMarketing,120000,94500\nEngineering,240000,231200\n" },
  { room: 1, name: "vendor-invoices-july.csv", mime: "text/csv", uploader: "chloe.dubois@example.com", content: "invoice,vendor,amount\nINV-2041,Cloudline Hosting,4800\nINV-2042,Paper & Pixel Studio,7200\n" },
  { room: 1, name: "forecast-notes.md", mime: "text/markdown", uploader: "marco.rossi@example.com", content: "## Forecast notes\n\nRevenue tracking 4% above plan for Q3.\n" },
  { room: 2, name: "release-plan.md", mime: "text/markdown", uploader: "jun.park@example.com", content: "# Release plan\n\nBeta: week 1. Store review: week 3. Launch: week 4.\n" },
  { room: 2, name: "beta-tester-feedback.csv", mime: "text/csv", uploader: "sam.okafor@example.com", content: "tester,platform,rating\nT-101,iOS,4\nT-102,Android,5\n" },
  { room: 2, name: "app-store-copy.txt", mime: "text/plain", uploader: "lena.fischer@example.com", content: "Short description: Share files with your team, safely.\n" },
];

// Fills an empty Supabase project with the starting data. Does nothing once users exist.
export async function seedIfEmpty(sb: SupabaseClient, bucket: string) {
  const existing = await sb.from("users").select("id", { count: "exact", head: true });
  if (existing.error) throw new Error(existing.error.message);
  if (existing.count) return;

  const passwordHash = hashPassword(SAMPLE_PASSWORD);
  const at = (hoursAgo: number) => new Date(Date.now() - hoursAgo * 3_600_000).toISOString();

  const userRows = must(
    await sb
      .from("users")
      .insert(
        USERS.map((u) => ({
          name: u.name,
          email: u.email,
          password_hash: passwordHash,
          role: u.role,
          status: u.status,
          created_at: at(240),
        })),
      )
      .select("id,email"),
  );
  const userIds = new Map<string, number>(userRows.map((r) => [r.email, r.id]));

  const roomRows = must(
    await sb
      .from("rooms")
      .insert(
        ROOMS.map((room, i) => ({
          name: room.name,
          description: room.description,
          admin_id: userIds.get(room.admin),
          created_at: at(200 - i),
        })),
      )
      .select("id,name"),
  );
  const roomIds = ROOMS.map((room) => roomRows.find((r) => r.name === room.name)!.id as number);

  const memberships: { room_id: number; user_id: number; added_at: string }[] = [];
  const activity: { actor_id: number; room_id: number; file_id: number | null; action: string; detail: string; created_at: string }[] = [];
  ROOMS.forEach((room, i) => {
    const adminId = userIds.get(room.admin) as number;
    for (const email of room.members) {
      memberships.push({ room_id: roomIds[i], user_id: userIds.get(email) as number, added_at: at(120) });
      activity.push({ actor_id: adminId, room_id: roomIds[i], file_id: null, action: "member_add", detail: email, created_at: at(120) });
    }
  });
  must(await sb.from("memberships").insert(memberships));

  for (const [i, f] of FILES.entries()) {
    const content = Buffer.from(f.content, "utf8");
    const roomId = roomIds[f.room];
    const uploaderId = userIds.get(f.uploader) as number;
    const storagePath = `${roomId}/${randomUUID()}`;
    must(await sb.storage.from(bucket).upload(storagePath, content, { contentType: f.mime }));
    const uploadedAt = at(6 + i * 9);
    const file = must(
      await sb
        .from("files")
        .insert({
          room_id: roomId,
          name: f.name,
          size: content.length,
          mime_type: f.mime,
          sha256: sha256Hex(content),
          storage_path: storagePath,
          uploader_id: uploaderId,
          uploaded_at: uploadedAt,
        })
        .select("id")
        .single(),
    );
    activity.push({ actor_id: uploaderId, room_id: roomId, file_id: file.id, action: "file_uploaded", detail: f.name, created_at: uploadedAt });
  }
  must(await sb.from("activity").insert(activity));
}
