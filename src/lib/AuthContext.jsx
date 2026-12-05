import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { createContext, useContext, useMemo } from "react";
import { base44 } from "@/api/base44Client";
import { getSupabase } from "@/lib/supabase-client";
import { currentUrl } from "@/lib/authReturnTo";

/**
 * Resolve Supabase first when a Supabase session exists, otherwise preserve the
 * legacy Base44 session. This lets the application migrate account-by-account
 * without changing the global route gate or breaking existing Base44 players.
 *
 * A present but invalid/unprovisioned Supabase session is an error, not a reason
 * to fall back to a possibly stale Base44 token.
 */
export const authQuery = queryOptions({
  queryKey: ["auth", "me"],
  queryFn: async () => {
    const supabase = getSupabase();
    const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
    if (sessionError) throw sessionError;

    if (sessionData.session) {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError || !authData.user) {
        throw authError || new Error("تعذّر التحقق من جلسة Supabase.");
      }

      const { data: appUser, error: appUserError } = await supabase
        .from("app_users")
        .select("id, auth_user_id, email, full_name, display_name, avatar_url, role")
        .eq("auth_user_id", authData.user.id)
        .maybeSingle();

      if (appUserError) throw appUserError;
      if (!appUser) {
        throw new Error("حسابك موثّق، لكن ملف اللاعب غير مجهّز في قاعدة البيانات.");
      }

      return {
        user: {
          ...authData.user,
          ...appUser,
          id: appUser.id,
          auth_user_id: authData.user.id,
          email: authData.user.email || appUser.email,
          role: appUser.role === "admin" ? "admin" : "user",
          _authProvider: "supabase",
        },
        error: null,
      };
    }

    // Legacy path remains unchanged for players who still use Base44.
    if (!base44.auth.hasToken()) return { user: null, error: null };
    try {
      return { user: await base44.auth.me(), error: null };
    } catch (err) {
      if (err?.data?.extra_data?.reason === "user_not_registered") {
        return { user: null, error: { type: "user_not_registered", message: "Not registered" } };
      }
      if (err?.status === 401 || err?.status === 403) return { user: null, error: null };
      throw err;
    }
  },
  staleTime: Infinity,
  retry: false,
});

const AuthContext = createContext(null);

/**
 * Client-side session state. The server renders every page anonymously and the
 * query only runs in the browser after hydration, so the first client render
 * matches the server markup. Gate user-specific UI on `isLoadingAuth`.
 */
export function AuthProvider({ children }) {
  const queryClient = useQueryClient();
  const { data, error, isPending } = useQuery(authQuery);

  const value = useMemo(
    () => ({
      user: data?.user ?? null,
      isAuthenticated: !!data?.user,
      isLoadingAuth: isPending,
      authError: data?.error ?? (error ? { type: "unknown", message: error.message ?? "Failed to load session" } : null),
      refresh: () => queryClient.fetchQuery({ ...authQuery, staleTime: 0 }),
      logout: async () => {
        if (data?.user?._authProvider === "supabase") {
          const { error: signOutError } = await getSupabase().auth.signOut();
          if (signOutError) throw signOutError;
          queryClient.setQueryData(authQuery.queryKey, { user: null, error: null });
          window.location.assign("/");
          return;
        }
        queryClient.setQueryData(authQuery.queryKey, { user: null, error: null });
        base44.auth.logout(window.location.origin);
      },
      // Keep the established platform-aware login redirect for legacy navigation.
      navigateToLogin: () => base44.auth.redirectToLogin(currentUrl()),
    }),
    [data, error, isPending, queryClient],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
