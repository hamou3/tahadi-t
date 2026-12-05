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


/** Requires the assigned captain, not merely any member of the same team. */
export async function requireSupabaseRoomCaptain(context, roomId) {
  const access = await getSupabaseRoomAccess(context, roomId);
  if (!access.player.is_captain || !["A", "B"].includes(access.player.team)) {
    throw accessError("Only the assigned team captain can perform this action.", 403, "ROOM_CAPTAIN_REQUIRED");
  }
  return access;
}

/** Requires the current saboteur identity to agree with the private player row. */
export async function requireSupabaseRoomSaboteur(context, roomId) {
  const access = await getSupabaseRoomAccess(context, roomId);
  if (
    access.room.saboteur_user_id !== access.actor.id ||
    !access.player.is_saboteur ||
    access.room.saboteur_revealed
  ) {
    throw accessError("This action is only available to the unrevealed saboteur.", 403, "ROOM_SABOTEUR_REQUIRED");
  }
  return access;
}

/** The referee assignment is checked against both room and player records. */
export async function requireSupabaseAssignedReferee(context, roomId) {
  const access = await getSupabaseRoomAccess(context, roomId);
  if (
    access.room.referee_user_id !== access.actor.id ||
    access.room.referee_player_id !== access.player.id ||
    !access.player.is_referee
  ) {
    throw accessError("Only the assigned referee can perform this action.", 403, "ROOM_REFEREE_REQUIRED");
  }
  return access;
}

/** Shak turn actions require the living human player whose turn is active. */
export async function requireSupabaseShakTurn(context, partyId) {
  const access = await getSupabasePartyAccess(context, partyId);
  if (
    access.party.mode !== "shak" ||
    access.party.status !== "playing" ||
    access.party.phase !== "turn" ||
    access.party.turn_user_id !== access.actor.id ||
    access.player.alive === false ||
    access.player.is_bot === true
  ) {
    throw accessError("It is not your active turn.", 403, "PARTY_TURN_REQUIRED");
  }
  return access;
}

/** Admin-only operations are tied to the single verified owner identity. */
export function requireSupabaseOwner(context) {
  const actor = getVerifiedSupabaseActor(context);
  const email = String(context?.supabaseUser?.email || actor.email || "").trim().toLowerCase();
  if (
    actor.role !== "admin" ||
    email !== "yujiohh123@gmail.com" ||
    !context?.supabaseUser?.email_confirmed_at
  ) {
    throw accessError("Administrator access is required.", 403, "ADMIN_REQUIRED");
  }
  return actor;
}
