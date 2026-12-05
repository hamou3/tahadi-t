import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseMiddleware, requireSupabaseUser } from "@/lib/supabase-middleware";
import { createSupabaseAdminClient } from "@/lib/supabase-admin.server";
import { getSupabaseRoomAccess, getVerifiedSupabaseActor } from "@/lib/supabase-game-authorization.server";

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
      .select("id,user_id,name,avatar_url,team,slot,is_host,is_captain,is_referee,is_bot,bot_level,bot_avatar,bot_style,last_seen,joined_at")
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
        saboteurEnabled: !!room.saboteur_enabled,
        refereeEnabled: !!room.referee_enabled,
        refereeName: "",
        teamNames: {
          A: String(room.team_a_name || "").trim() || "الفريق البنفسجي",
          B: String(room.team_b_name || "").trim() || "الفريق الأزرق",
        },
        teamSquads: { A: room.team_a_squad_id || "", B: room.team_b_squad_id || "" },
        namingTeam: "",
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
        botLevel: player.bot_level || "",
        botAvatar: player.bot_avatar || "",
        botStyle: player.bot_style || "",
        isMe: player.user_id === context.user.id,
        online: !!player.is_bot || player.user_id === context.user.id ||
          (!!player.last_seen && Date.now() - new Date(player.last_seen).getTime() < 15000),
        joinedAt: player.joined_at || null,
      })),
    };
    const referee = (players || []).find((player) => player.is_referee);
    const teamA = (players || []).filter((player) =>
      player.team === "A" && !player.is_bot && !player.is_referee
    ).sort((a, b) => new Date(a.joined_at || 0).getTime() - new Date(b.joined_at || 0).getTime());
    const teamB = (players || []).filter((player) =>
      player.team === "B" && !player.is_bot && !player.is_referee
    ).sort((a, b) => new Date(a.joined_at || 0).getTime() - new Date(b.joined_at || 0).getTime());
    state.room.refereeName = referee?.name || "";
    if (room.status === "waiting") {
      if (!room.team_a_squad_id && teamA[0]?.user_id === context.user.id) state.room.namingTeam = "A";
      if (!room.team_b_squad_id && teamB[0]?.user_id === context.user.id) state.room.namingTeam = "B";
    }

  });


/**
 * Finds the current user's resumable room without returning room/player secrets.
 * Stale and finished rooms are ignored; cleanup is left to a separate,
 * transactional maintenance operation.
 */
export const findSupabaseActiveRoom = createServerFn({ method: "POST" })
  .middleware(requireSupabaseSession)
  .validator(z.object({}))
  .handler(async ({ context }) => {
    const actor = getVerifiedSupabaseActor(context);
    const client = createSupabaseAdminClient();

    const { data: seats, error: seatsError } = await client
      .from("room_players")
      .select("room_id,joined_at")
      .eq("user_id", actor.id)
      .order("joined_at", { ascending: false })
      .limit(20);

    if (seatsError) throw seatsError;
    if (!seats?.length) return { ok: true, roomId: "", status: "" };

    const roomIds = [...new Set(seats.map((seat) => seat.room_id).filter(Boolean))];
    const { data: rooms, error: roomsError } = await client
      .from("rooms")
      .select("id,status,last_activity,created_date")
      .in("id", roomIds);

    if (roomsError) throw roomsError;

    const now = Date.now();
    const room = (rooms || [])
      .filter((entry) => entry.status === "waiting" || entry.status === "playing")
      .filter((entry) => {
        const timestamp = new Date(entry.last_activity || entry.created_date || 0).getTime();
        return Number.isFinite(timestamp) && timestamp > 0 && now - timestamp <= 60 * 60 * 1000;
      })
      .sort((a, b) =>
        new Date(b.last_activity || b.created_date).getTime() -
        new Date(a.last_activity || a.created_date).getTime()
      )[0];

    return room
      ? { ok: true, roomId: room.id, status: room.status }
      : { ok: true, roomId: "", status: "" };
  });
