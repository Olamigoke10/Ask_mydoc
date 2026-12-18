// Client-safe. Uses only the public anon key, and only to upload to a signed URL
// the server created. Tables have RLS on with no policies, so this key can't read data.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

export function getBrowserSupabase(): SupabaseClient {
  if (!client) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !anonKey) {
      throw new Error("Uploads aren't set up yet: Supabase URL or anon key is missing.");
    }
    client = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  }
  return client;
}
