import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseMiddleware, requireSupabaseUser } from "@/lib/supabase-middleware";
import { displayName } from "@/lib/user-name";
import { levelProgress } from "@/lib/progression";

const requireSupabaseSession = [supabaseMiddleware, requireSupabaseUser];

async function loadAppUser(supabase, authUserId) {
  const { data, error } = await supabase
    .from("app_users")
    .select("id, auth_user_id, email, full_name, display_name, avatar_url, role")
    .eq("auth_user_id", authUserId)
    .maybeSingle();

  if (error) throw error;
  return data;
}

async function ensureSupabaseProfile(supabase, user) {
  const { data: existing, error: readError } = await supabase
    .from("player_profiles")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();

  if (readError) throw readError;
  if (existing) return existing;

  const { data: appUser, error: appUserError } = await supabase
    .from("app_users")
    .select("display_name, full_name, avatar_url")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (appUserError) throw appUserError;

  const name = displayName({
    display_name: appUser?.display_name,
    full_name: appUser?.full_name,
    user_metadata: user.user_metadata,
  });

  const { data: created, error: insertError } = await supabase
    .from("player_profiles")
    .insert({
      user_id: user.id,
      display_name: name,
      avatar_url: appUser?.avatar_url || "",
      xp: 0,
      level: 1,
      matches: 0,
      wins: 0,
      losses: 0,
      draws: 0,
      correct_answers: 0,
      wrong_answers: 0,
      win_streak: 0,
      best_streak: 0,
      achievements: [],
    })
    .select("*")
    .single();

  // A concurrent first request may have created the unique user_id row.
  if (insertError?.code === "23505") {
    const { data: raced, error: racedError } = await supabase
      .from("player_profiles")
      .select("*")
      .eq("user_id", user.id)
      .single();
    if (racedError) throw racedError;
    return raced;
  }
  if (insertError) throw insertError;
  return created;
}

/** Supabase-backed owner check. The role is read from app_users, never auth metadata. */
export const claimSupabaseOwner = createServerFn({ method: "POST" })
  .middleware(requireSupabaseSession)
  .handler(async ({ context }) => {
    const appUser = await loadAppUser(context.supabase, context.user.id);
    const confirmedEmail = context.user.email_confirmed_at
      ? String(context.user.email || "").trim().toLowerCase()
      : "";

    const isOwner =
      confirmedEmail === "yujiohh123@gmail.com" &&
      appUser?.role === "admin" &&
      String(appUser?.email || "").trim().toLowerCase() === confirmedEmail;

    return { isOwner, role: isOwner ? "admin" : "user" };
  });

/** Reads the signed-in player's own Supabase profile and recent match history. */
export const getMySupabaseProfile = createServerFn({ method: "POST" })
  .middleware(requireSupabaseSession)
  .handler(async ({ context }) => {
    const { supabase, user } = context;
    const profile = await ensureSupabaseProfile(supabase, user);

    const { data: history, error: historyError } = await supabase
      .from("player_matches")
      .select("*")
      .eq("user_id", user.id)
      .order("played_at", { ascending: false })
      .limit(8);

    if (historyError) throw historyError;

    return {
      ok: true,
      profile: { ...profile, achievements: profile.achievements || [] },
      progress: levelProgress(profile.xp),
      history: history || [],
    };
  });

/** Updates only the current player's public name/avatar; XP and statistics are not writable. */
export const updateMySupabaseProfile = createServerFn({ method: "POST" })
  .middleware(requireSupabaseSession)
  .validator(
    z.object({
      displayName: z.string().trim().min(2).max(20).optional(),
      avatarUrl: z.string().max(600).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const patch = {};

    if (typeof data.displayName === "string") {
      const clean = data.displayName.replace(/\\s+/g, " ").trim().slice(0, 20);
      if (clean.length < 2) {
        return { ok: false, error: "الاسم يجب أن يكون حرفين على الأقل." };
      }
      patch.display_name = clean;
    }

    if (typeof data.avatarUrl === "string") {
      const avatarUrl = data.avatarUrl.trim();
      if (avatarUrl && !/^https:\\/\\//i.test(avatarUrl)) {
        return { ok: false, error: "رابط الصورة غير صالح." };
      }
      patch.avatar_url = avatarUrl;
    }

    if (!Object.keys(patch).length) {
      return { ok: false, error: "لا يوجد تغيير لحفظه." };
    }

    const { data: updated, error } = await context.supabase
      .from("player_profiles")
      .update(patch)
      .eq("user_id", context.user.id)
      .select("id, user_id, display_name, avatar_url, xp, level, matches, wins, losses, draws, correct_answers, wrong_answers, win_streak, best_streak, achievements")
      .single();

    if (error) throw error;
    return { ok: true, profile: updated };
  });
