import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getSupabase } from "@/lib/supabase-client";
import { currentUrl } from "@/lib/authReturnTo";

const SupabaseAuthContext = createContext(null);

/**
 * Resolve the Supabase Auth identity into the application's public player shape.
 * Authorization still comes from app_users.role under RLS; auth metadata is never
 * treated as an administrator source.
 */
export function SupabaseAuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [authError, setAuthError] = useState(null);

  const resolveUser = useCallback(async (authUser) => {
    if (!authUser) {
      setUser(null);
      return null;
    }

    const supabase = getSupabase();
    const [{ data: appUser, error: appUserError }, { data: profile, error: profileError }] =
      await Promise.all([
        supabase
          .from("app_users")
          .select("id, auth_user_id, email, full_name, display_name, avatar_url, role")
          .eq("auth_user_id", authUser.id)
          .maybeSingle(),
        supabase
          .from("player_profiles")
          .select("display_name, avatar_url, xp, level, matches, wins, losses, draws")
          .eq("user_id", authUser.id)
          .maybeSingle(),
      ]);

    if (appUserError) throw appUserError;
    if (profileError) throw profileError;
    if (!appUser) throw new Error("Application profile is not provisioned.");

    const resolved = {
      ...authUser,
      ...(appUser || {}),
      ...(profile || {}),
      id: appUser.id,
      auth_user_id: authUser.id,
      email: authUser.email,
      role: appUser?.role === "admin" ? "admin" : "user",
    };
    setUser(resolved);
    return resolved;
  }, []);

  useEffect(() => {
    let alive = true;
    let subscription;

    async function initialize() {
      try {
        const supabase = getSupabase();
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (!alive) return;
        await resolveUser(data.session?.user ?? null);
        if (!alive) return;
        setAuthError(null);

        const result = supabase.auth.onAuthStateChange((_event, session) => {
          const authUser = session?.user ?? null;
          if (!authUser) {
            if (alive) {
              setUser(null);
              setAuthError(null);
            }
            return;
          }

          // Defer database reads until after the auth callback releases its lock.
          window.setTimeout(() => {
            if (!alive) return;
            resolveUser(authUser).catch((error) => {
              if (alive) {
                setAuthError({ type: "unknown", message: error?.message || "Failed to load account" });
              }
            });
          }, 0);
        });
        subscription = result.data.subscription;
      } catch (error) {
        if (alive) setAuthError({ type: "unknown", message: error?.message || "Failed to load session" });
      } finally {
        if (alive) setIsLoadingAuth(false);
      }
    }

    initialize();
    return () => {
      alive = false;
      subscription?.unsubscribe();
    };
  }, [resolveUser]);

  const refresh = useCallback(async () => {
    const { data, error } = await getSupabase().auth.getUser();
    if (error) throw error;
    setAuthError(null);
    return resolveUser(data.user ?? null);
  }, [resolveUser]);

  const logout = useCallback(async () => {
    const { error } = await getSupabase().auth.signOut();
    if (error) throw error;
    setUser(null);
    window.location.assign("/");
  }, []);

  const navigateToLogin = useCallback(() => {
    const returnTo = currentUrl();
    window.location.assign(`/login?returnTo=${encodeURIComponent(returnTo)}`);
  }, []);

  const value = useMemo(() => ({
    user,
    isAuthenticated: Boolean(user),
    isLoadingAuth,
    authError,
    refresh,
    logout,
    navigateToLogin,
  }), [user, isLoadingAuth, authError, refresh, logout, navigateToLogin]);

  return <SupabaseAuthContext.Provider value={value}>{children}</SupabaseAuthContext.Provider>;
}

export function useSupabaseAuth() {
  const context = useContext(SupabaseAuthContext);
  if (!context) throw new Error("useSupabaseAuth must be used within <SupabaseAuthProvider>");
  return context;
}
