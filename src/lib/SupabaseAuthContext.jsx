import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getSupabase } from "@/lib/supabase-client";
import { currentUrl } from "@/lib/authReturnTo";

const SupabaseAuthContext = createContext(null);

/**
 * Supabase-backed auth state, kept separate from the live Base44 provider during
 * the staged migration. Switch the root provider only after auth pages and
 * protected server functions have been ported and tested.
 */
export function SupabaseAuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [authError, setAuthError] = useState(null);

  useEffect(() => {
    let alive = true;
    let subscription;

    async function initialize() {
      try {
        const supabase = getSupabase();
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (!alive) return;
        setUser(data.session?.user ?? null);
        setAuthError(null);
        const result = supabase.auth.onAuthStateChange((_event, session) => {
          if (!alive) return;
          setUser(session?.user ?? null);
          setAuthError(null);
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
  }, []);

  const refresh = useCallback(async () => {
    const { data, error } = await getSupabase().auth.getUser();
    if (error) throw error;
    setUser(data.user ?? null);
    setAuthError(null);
    return data.user ?? null;
  }, []);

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
