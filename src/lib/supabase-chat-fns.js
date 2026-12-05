import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseMiddleware, requireSupabaseUser } from "@/lib/supabase-middleware";
import { createSupabaseAdminClient } from "@/lib/supabase-admin.server";

const requireSupabaseSession = [supabaseMiddleware, requireSupabaseUser];
const database = () => createSupabaseAdminClient();
const MESSAGE_LIMIT = 120;

function publicRoomMessage(row) {
  return {
    id: row.id,
    playerId: row.player_id || "",
    name: row.player_name || "لاعب",
    avatarUrl: row.avatar_url || "",
    text: row.text || "",
    team: row.team || "none",
    createdAt: row.created_date || "",
  };
}

async function getRoomMember(client, roomId, userId) {
  const { data, error } = await client
    .from("room_players")
    .select("id,user_id,name,avatar_url,team,is_bot")
    .eq("room_id", roomId)
    .eq("user_id", userId)
    .or("is_bot.is.null,is_bot.eq.false")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export const listSupabaseRoomMessages = createServerFn({ method: "POST" })
  .middleware(requireSupabaseSession)
  .validator(z.object({
    roomId: z.string().trim().min(1).max(128),
    scope: z.enum(["room", "team"]),
  }))
  .handler(async ({ data, context }) => {
    const client = database();
    const userId = context.user.id;
    const [{ data: room, error: roomError }, member] = await Promise.all([
      client.from("rooms").select("id,status").eq("id", data.roomId).maybeSingle(),
      getRoomMember(client, data.roomId, userId),
    ]);
    if (roomError) throw roomError;
    if (!room) return { ok: false, error: "الغرفة غير موجودة." };
    if (!member) return { ok: false, error: "لست لاعباً في هذه الغرفة." };
    if (data.scope === "team" && !["A", "B"].includes(member.team)) {
      return { ok: true, messages: [], canSend: false, error: "لست في فريق بعد، لا يمكنك فتح شات الفريق." };
    }

    let query = client.from("room_messages").select(
      "id,player_id,player_name,avatar_url,text,team,created_date"
    ).eq("room_id", room.id).eq("scope", data.scope);
    if (data.scope === "team") query = query.eq("team", member.team);
    const { data: rows, error } = await query.order("created_date", { ascending: false }).limit(MESSAGE_LIMIT);
    if (error) throw error;

    return {
      ok: true,
      messages: (rows || []).reverse().map(publicRoomMessage),
      canSend: room.status !== "finished",
      error: "",
    };
  });

export const sendSupabaseRoomMessage = createServerFn({ method: "POST" })
  .middleware(requireSupabaseSession)
  .validator(z.object({
    roomId: z.string().trim().min(1).max(128),
    scope: z.enum(["room", "team"]),
    text: z.string().trim().min(1).max(300),
  }))
  .handler(async ({ data, context }) => {
    const client = database();
    const [{ data: room, error: roomError }, member] = await Promise.all([
      client.from("rooms").select("id,status").eq("id", data.roomId).maybeSingle(),
      getRoomMember(client, data.roomId, context.user.id),
    ]);
    if (roomError) throw roomError;
    if (!room) return { ok: false, error: "الغرفة غير موجودة." };
    if (!member) return { ok: false, error: "لست لاعباً في هذه الغرفة." };
    if (room.status === "finished") return { ok: false, error: "انتهت المباراة وأُغلق الشات." };
    if (data.scope === "team" && !["A", "B"].includes(member.team)) {
      return { ok: false, error: "لست في فريق بعد." };
    }

    const { data: created, error } = await client.from("room_messages").insert({
      room_id: room.id,
      scope: data.scope,
      team: data.scope === "team" ? member.team : "none",
      player_id: member.id,
      player_name: member.name || "لاعب",
      avatar_url: member.avatar_url || "",
      text: data.text,
    }).select("id,player_id,player_name,avatar_url,text,team,created_date").single();
    if (error) throw error;
    return { ok: true, message: publicRoomMessage(created) };
  });

export const listSupabasePartyMessages = createServerFn({ method: "POST" })
  .middleware(requireSupabaseSession)
  .validator(z.object({
    partyId: z.string().trim().min(1).max(128),
    scope: z.enum(["room", "team"]),
  }))
  .handler(async ({ data, context }) => {
    const client = database();
    const [{ data: party, error: partyError }, { data: member, error: memberError }] = await Promise.all([
      client.from("party_rooms").select("id").eq("id", data.partyId).maybeSingle(),
      client.from("party_players").select("id,user_id,name,team,is_bot")
        .eq("party_id", data.partyId).eq("user_id", context.user.id).or("is_bot.is.null,is_bot.eq.false").limit(1).maybeSingle(),
    ]);
    if (partyError) throw partyError;
    if (memberError) throw memberError;
    if (!party) return { ok: false, error: "الغرفة اتقفلت." };
    if (!member) return { ok: false, error: "أنت مش في الغرفة دي." };
    if (data.scope === "team" && !["A", "B"].includes(member.team)) {
      return { ok: true, messages: [] };
    }

    let query = client.from("party_messages").select("id,user_id,name,text,is_bot,created_date")
      .eq("party_id", data.partyId).eq("scope", data.scope);
    if (data.scope === "team") query = query.eq("team", member.team);
    const { data: rows, error } = await query.order("created_date", { ascending: true }).limit(60);
    if (error) throw error;
    return {
      ok: true,
      messages: (rows || []).map((row) => ({
        id: row.id,
        name: row.name || "لاعب",
        text: row.text || "",
        isBot: !!row.is_bot,
        mine: row.user_id === context.user.id,
      })),
    };
  });

export const sendSupabasePartyMessage = createServerFn({ method: "POST" })
  .middleware(requireSupabaseSession)
  .validator(z.object({
    partyId: z.string().trim().min(1).max(128),
    text: z.string().trim().min(1).max(200),
    scope: z.enum(["room", "team"]),
  }))
  .handler(async ({ data, context }) => {
    const client = database();
    const [{ data: party, error: partyError }, { data: member, error: memberError }] = await Promise.all([
      client.from("party_rooms").select("id,status").eq("id", data.partyId).maybeSingle(),
      client.from("party_players").select("id,user_id,name,team,is_bot")
        .eq("party_id", data.partyId).eq("user_id", context.user.id).or("is_bot.is.null,is_bot.eq.false").limit(1).maybeSingle(),
    ]);
    if (partyError) throw partyError;
    if (memberError) throw memberError;
    if (!party) return { ok: false, error: "الغرفة اتقفلت." };
    if (!member) return { ok: false, error: "أنت مش في الغرفة دي." };
    if (party.status === "finished") return { ok: false, error: "انتهت المباراة وأُغلق الشات." };
    if (data.scope === "team" && !["A", "B"].includes(member.team)) {
      return { ok: false, error: "لست في فريق بعد." };
    }

    const text = data.text.replace(/\s+/g, " ").trim().slice(0, 140);
    if (!text) return { ok: false, error: "اكتب رسالة الأول." };
    const { error } = await client.from("party_messages").insert({
      party_id: data.partyId,
      scope: data.scope,
      team: data.scope === "team" ? member.team : "none",
      user_id: context.user.id,
      name: member.name || "لاعب",
      text,
      is_bot: false,
    });
    if (error) throw error;
    return { ok: true };
  });
