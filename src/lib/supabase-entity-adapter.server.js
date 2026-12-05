import { createSupabaseAdminClient } from "@/lib/supabase-admin.server";

const ENTITY_TABLES = Object.freeze({
  Challenge: "challenges", ChallengeSolution: "challenge_solutions", ContentSeen: "content_seen",
  DailyAttempt: "daily_attempts", DailyChallenge: "daily_challenges", MatchEvent: "match_events",
  MatchResult: "match_results", PartyContent: "party_contents", PartyGuess: "party_guesses",
  PartyMessage: "party_messages", PartyPlayer: "party_players", PartyRoom: "party_rooms",
  PartyTurn: "party_turns", PlayerMatch: "player_matches", PlayerProfile: "player_profiles",
  PowerUse: "power_uses", Room: "rooms", RoomMessage: "room_messages", RoomPlayer: "room_players",
  Sabotage: "sabotages", SaboteurVote: "saboteur_votes", SiteSettings: "site_settings",
  Squad: "squads", SquadInvite: "squad_invites", Submission: "submissions", User: "app_users",
});

function throwIfError(error) {
  if (error) throw error;
}

function applyFilters(query, filters = {}) {
  for (const [column, expected] of Object.entries(filters || {})) {
    if (expected && typeof expected === "object" && !Array.isArray(expected)) {
      for (const [operator, value] of Object.entries(expected)) {
        switch (operator) {
          case "$eq": query = query.eq(column, value); break;
          case "$ne": query = query.neq(column, value); break;
          case "$gt": query = query.gt(column, value); break;
          case "$gte": query = query.gte(column, value); break;
          case "$lt": query = query.lt(column, value); break;
          case "$lte": query = query.lte(column, value); break;
          case "$in":
            if (!Array.isArray(value)) throw new TypeError(`Expected an array for ${column}.$in`);
            query = query.in(column, value);
            break;
          case "$is": query = query.is(column, value); break;
          case "$contains": query = query.contains(column, value); break;
          default: throw new TypeError(`Unsupported Base44 filter operator: ${operator}`);
        }
      }
    } else if (expected === null) {
      query = query.is(column, null);
    } else {
      query = query.eq(column, expected);
    }
  }
  return query;
}

function applyOptions(query, options = {}) {
  if (options?.sort) {
    const descending = String(options.sort).startsWith("-");
    const column = descending ? String(options.sort).slice(1) : String(options.sort);
    if (!column) throw new TypeError("Invalid sort column.");
    query = query.order(column, { ascending: !descending });
  }
  if (Number.isInteger(options?.limit) && options.limit >= 0) query = query.limit(options.limit);
  return query;
}

/**
 * Server-only compatibility for Base44 Entity calls currently present in the app.
 * context must be produced by supabaseMiddleware followed by requireSupabaseUser.
 * This adapter bypasses RLS, so every server function must still enforce ownership,
 * room membership, host/referee/admin permissions, and safe response shaping.
 */
export function createSupabaseEntityAdapter(context) {
  const actor = context?.user;
  const verifiedAuthId = context?.supabaseUser?.id;
  if (!actor || typeof actor.id !== "string" || !actor.id ||
      !verifiedAuthId || actor.auth_user_id !== verifiedAuthId) {
    throw new Error("A verified Supabase application context is required before database access.");
  }

  const client = createSupabaseAdminClient();
  const entities = Object.fromEntries(Object.entries(ENTITY_TABLES).map(([entityName, tableName]) => {
    const table = () => client.from(tableName);
    return [entityName, {
      async filter(filters = {}, options = {}) {
        const { data, error } = await applyOptions(applyFilters(table().select("*"), filters), options);
        throwIfError(error);
        return data || [];
      },
      async list(sort, limit) {
        const options = {};
        if (sort) options.sort = sort;
        if (Number.isInteger(limit)) options.limit = limit;
        const { data, error } = await applyOptions(table().select("*"), options);
        throwIfError(error);
        return data || [];
      },
      async get(id) {
        const { data, error } = await table().select("*").eq("id", id).maybeSingle();
        throwIfError(error);
        return data;
      },
      async create(values) {
        const { data, error } = await table().insert(values).select("*").single();
        throwIfError(error);
        return data;
      },
      async update(id, patch) {
        const { data, error } = await table().update(patch).eq("id", id).select("*").maybeSingle();
        throwIfError(error);
        return data;
      },
      async delete(id) {
        const { data, error } = await table().delete().eq("id", id).select("id").maybeSingle();
        throwIfError(error);
        return data;
      },
      async bulkCreate(rows) {
        if (!Array.isArray(rows) || rows.length === 0) return [];
        const { data, error } = await table().insert(rows).select("*");
        throwIfError(error);
        return data || [];
      },
      async bulkUpdate(rows) {
        if (!Array.isArray(rows) || rows.length === 0) return [];
        return Promise.all(rows.map(async ({ id, ...patch }) => {
          if (!id) throw new TypeError(`bulkUpdate(${entityName}) requires an id on every row.`);
          const { data, error } = await table().update(patch).eq("id", id).select("*").maybeSingle();
          throwIfError(error);
          return data;
        }));
      },
      async deleteMany(filters = {}) {
        if (!filters || Object.keys(filters).length === 0) {
          throw new TypeError(`deleteMany(${entityName}) requires at least one filter.`);
        }
        const { data, error } = await applyFilters(table().delete().select("id"), filters);
        throwIfError(error);
        return data || [];
      },
    }];
  }));
  return { entities };
}
