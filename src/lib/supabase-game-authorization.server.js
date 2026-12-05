import { createSupabaseAdminClient } from "@/lib/supabase-admin.server";

function accessError(message, status, code) {
  return Object.assign(new Error(message), { status, code });
}

/**
 * Validates the identity produced by supabaseMiddleware + requireSupabaseUser.
 * Never accept a user ID supplied by the browser as the acting identity.
 */
export function getVerifiedSupabaseActor(context) {
  const actor = context?.user;
  const authUser = context?.supabaseUser;
  if (
    !actor ||
    typeof actor.id !== "string" ||
    !actor.id ||
    !authUser?.id ||
    actor.auth_user_id !== authUser.id ||
    actor.id !== authUser.id
  ) {
    throw accessError("A verified Supabase application session is required.", 401, "UNAUTHORIZED");
  }
  return actor;
}

function gameAdminClient(context) {
  getVerifiedSupabaseActor(context);
  return createSupabaseAdminClient();
}

/**
 * Internal authorization lookup for a room. The returned rows must stay on the
 * server: room/player records contain hidden roles and match state.
 */
export async function getSupabaseRoomAccess(context, roomId) {
  if (typeof roomId !== "string" || !roomId.trim()) {
    throw new TypeError("A room ID is required.");
  }

  const actor = getVerifiedSupabaseActor(context);
  const client = gameAdminClient(context);
  const [{ data: room, error: roomError }, { data: player, error: playerError }] = await Promise.all([
    client.from("rooms").select("*").eq("id", roomId).maybeSingle(),
    client
      .from("room_players")
      .select("*")
      .eq("room_id", roomId)
      .eq("user_id", actor.id)
      .eq("is_bot", false)
      .order("joined_at", { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);

  if (roomError) throw roomError;
  if (playerError) throw playerError;
  if (!room) throw accessError("Room not found.", 404, "ROOM_NOT_FOUND");
  if (!player) throw accessError("You are not a member of this room.", 403, "ROOM_MEMBERSHIP_REQUIRED");

  return { actor, room, player };
}

export async function requireSupabaseRoomHost(context, roomId) {
  const access = await getSupabaseRoomAccess(context, roomId);
  if (!access.player.is_host) {
    throw accessError("Only the room host can perform this action.", 403, "ROOM_HOST_REQUIRED");
  }
  return access;
}

export async function requireSupabaseRoomReferee(context, roomId) {
  const access = await getSupabaseRoomAccess(context, roomId);
  if (!access.player.is_referee) {
    throw accessError("Only the assigned referee can perform this action.", 403, "ROOM_REFEREE_REQUIRED");
  }
  return access;
}

/** Internal authorization lookup for party rooms; never return these rows to clients unfiltered. */
export async function getSupabasePartyAccess(context, partyId) {
  if (typeof partyId !== "string" || !partyId.trim()) {
    throw new TypeError("A party ID is required.");
  }

  const actor = getVerifiedSupabaseActor(context);
  const client = gameAdminClient(context);
  const [{ data: party, error: partyError }, { data: player, error: playerError }] = await Promise.all([
    client.from("party_rooms").select("*").eq("id", partyId).maybeSingle(),
    client
      .from("party_players")
      .select("*")
      .eq("party_id", partyId)
      .eq("user_id", actor.id)
      .eq("is_bot", false)
      .order("joined_at", { ascending: true })
      .limit(1)
      .maybeSingle(),
  ]);

  if (partyError) throw partyError;
  if (playerError) throw playerError;
  if (!party) throw accessError("Party room not found.", 404, "PARTY_NOT_FOUND");
  if (!player) throw accessError("You are not a member of this party room.", 403, "PARTY_MEMBERSHIP_REQUIRED");

  return { actor, party, player };
}

export async function requireSupabasePartyHost(context, partyId) {
  const access = await getSupabasePartyAccess(context, partyId);
  if (!access.player.is_host || access.party.host_user_id !== access.actor.id) {
    throw accessError("Only the party host can perform this action.", 403, "PARTY_HOST_REQUIRED");
  }
  return access;
}
