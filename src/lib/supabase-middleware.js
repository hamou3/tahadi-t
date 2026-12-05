import { createMiddleware } from "@tanstack/react-start";
import { getRequest, setResponseStatus } from "@tanstack/react-start/server";
import { createSupabaseRequestClient, getSupabase } from "@/lib/supabase-client";

/**
 * Adds a request-scoped Supabase client to server functions.
 * The browser forwards only its Supabase access token; the server verifies it
 * with auth.getUser() before exposing the authenticated user to the handler.
 * RLS remains the authorization boundary for every database operation.
 */
export const supabaseMiddleware = createMiddleware({ type: "function" })
  .client(async ({ next }) => {
    const { data, error } = await getSupabase().auth.getSession();
    if (error) throw error;
    const token = data.session?.access_token;
    return next({ headers: token ? { Authorization: `Bearer ${token}` } : {} });
  })
  .server(async ({ next }) => {
    const request = getRequest();
    const authorization = request.headers.get("authorization") || "";
    const token = /^Bearer\s+(.+)$/i.exec(authorization)?.[1] || null;
    const supabase = createSupabaseRequestClient(token);
    let supabaseUser = null;

    if (token) {
      const { data, error } = await supabase.auth.getUser(token);
      if (error || !data.user) {
        setResponseStatus(401);
        throw Object.assign(new Error("Unauthorized"), { status: 401, code: "UNAUTHORIZED" });
      }
      supabaseUser = data.user;
    }

    return next({ context: { supabase, supabaseUser } });
  });

/** Add after supabaseMiddleware to require a valid Supabase Auth session. */
export const requireSupabaseUser = createMiddleware({ type: "function" }).server(async ({ next, context }) => {
  if (!context.supabaseUser) {
    setResponseStatus(401);
    throw Object.assign(new Error("Unauthorized"), { status: 401, code: "UNAUTHORIZED" });
  }
  return next({ context: { user: context.supabaseUser } });
});
