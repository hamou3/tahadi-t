import { createClient } from "@supabase/supabase-js";

let browserClient;

function config() {
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error("Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.");
  }
  return { url, key };
}

/** Browser singleton. Supabase Auth persists the session in the browser. */
export function getSupabase() {
  if (typeof window === "undefined") {
    throw new Error("getSupabase() is browser-only; use createSupabaseRequestClient() on the server.");
  }
  if (!browserClient) {
    const { url, key } = config();
    browserClient = createClient(url, key, {
      auth: {
        autoRefreshToken: true,
        detectSessionInUrl: true,
        persistSession: true,
      },
    });
  }
  return browserClient;
}

/** Server client scoped to the verified visitor JWT; never uses a service-role key. */
export function createSupabaseRequestClient(accessToken) {
  const { url, key } = config();
  return createClient(url, key, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
      storage: undefined,
    },
    global: {
      headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {},
    },
  });
}
