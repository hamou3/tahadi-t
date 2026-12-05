import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseMiddleware, requireSupabaseUser } from "@/lib/supabase-middleware";
import { createSupabaseAdminClient } from "@/lib/supabase-admin.server";
import { getSupabaseRoomAccess } from "@/lib/supabase-game-authorization.server";

const requireSupabaseSession = [supabaseMiddleware, requireSupabaseUser];

/**
 * Returns the authenticated member's lobby snapshot.
 *
 * This is intentionally read-only and returns an explicit public projection:
 * secret roles, bot plans/answers, sabotage state, and challenge solutions are
 * never selected or serialized. The legacy Base44 game functions remain active
 * until the Supabase auth provider and all lobby callers are migrated together.
 */
export const getSupabaseRoomLobby = createServerFn({ method: "POST" })
  .middleware(requireSupabaseSession)
  .validator(z.object({
    roomId: z.string().trim().min(1).max(128),
  }))
  .handler(async ({ data, context }) => {
    const { room } = await getSupabaseRoomAccess(context, data.roomId);
    const client = createSupabaseAdminClient();

    const { data: players, error: playersError } = await client
      .from("room_players")
      .select("id,user_id,name,avatar_url,team,slot,is_host,is_captain,is_referee,is_bot,joined_at")
      .eq("room_id", room.id)
      .order("joined_at", { ascending: true });

    if (playersError) throw playersError;

    return {
      ok: true,
      room: {
        id: room.id,
        code: room.code,
        status: room.status,
        teamSize: Number(room.team_size || 2),
        rounds: Number(room.rounds || 5),
        playersCount: Number(room.players_count || 0),
        currentRound: Number(room.current_round || 0),
        totalRounds: Number(room.total_rounds || 0),
        timerMode: room.timer_mode === "open" ? "open" : "timed",
        powersEnabled: !!room.powers_enabled,
        allowedPowers: Array.isArray(room.allowed_powers) ? room.allowed_powers : [],
        refereeEnabled: !!room.referee_enabled,
        teamAName: room.team_a_name || "",
        teamBName: room.team_b_name || "",
        syncTick: Number(room.sync_tick || 0),
        lastActivity: room.last_activity || null,
        finishedAt: room.finished_at || null,
      },
      players: (players || []).map((player) => ({
        id: player.id,
        userId: player.user_id,
        name: player.name || "لاعب",
        avatarUrl: player.avatar_url || "",
        team: player.team || "none",
        slot: Number(player.slot || 0),
        isHost: !!player.is_host,
        isCaptain: !!player.is_captain,
        isReferee: !!player.is_referee,
        isBot: !!player.is_bot,
        joinedAt: player.joined_at || null,
      })),
    };
  });
