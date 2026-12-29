import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { seedIfEmpty } from "../db/seed";
import { must } from "./result";

let client: SupabaseClient | null = null;
let ready: Promise<void> | null = null;

export function bucketName() {
  const name = process.env.SUPABASE_STORAGE_BUCKET;
  if (!name) throw new Error("SUPABASE_STORAGE_BUCKET is not set.");
  return name;
}

// Connects to Supabase with the service-role key, which stays on the server.
// The first call makes sure the storage bucket exists and the starting data is in place.
export async function getDb(): Promise<SupabaseClient> {
  if (!client) {
    const url = process.env.SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) {
      throw new Error("Supabase is not connected. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.");
    }
    client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  const sb = client;
  if (!ready) ready = prepare(sb).catch((error) => {
    ready = null;
    throw error;
  });
  await ready;
  return sb;
}

async function prepare(sb: SupabaseClient) {
  const bucket = bucketName();
  const { error } = await sb.storage.getBucket(bucket);
  if (error) must(await sb.storage.createBucket(bucket, { public: false }));
  await seedIfEmpty(sb, bucket);
}
