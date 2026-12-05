import { createClient } from "@supabase/supabase-js";
import { env } from "cloudflare:workers";

/**
 * Creates a privileged Supabase client for server-only game operations.
 *
 * IMPORTANT:
 * - This module must only be imported by *.server.js modules / server handlers.
 * - SUPABASE_SECRET_KEY is a Cloudflare runtime binding, never a VITE_ variable.
 * - The secret key bypasses RLS. Every caller must authenticate the user and
 *   authorize the requested game action before using this client.
 * - A new client is created per call so runtime bindings are read at request time.
 */
export function createSupabaseAdminClient() {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const secretKey = env.SUPABASE_SECRET_KEY;

  if (!url) {
    throw new Error("Missing VITE_SUPABASE_URL server configuration.");
  }
  if (!secretKey) {
    throw new Error("Missing Cloudflare SUPABASE_SECRET_KEY binding.");
  }

  return createClient(url, secretKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });
}
