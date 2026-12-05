import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { botChatLine } from "@/lib/party-chat-lines";

const db = (context) => context.getBase44().asServiceRole;
const asList = (value) => (Array.isArray(value) ? value : value?.items ?? []);

async function membership(database, partyId, userId) {
  const rows = asList(await database.entities.PartyPlayer.filter({ party_id: partyId, user_id: userId }));
  return rows[0] || null;
}

export const listPartyMessages = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string(), scope: z.enum(["room", "team"]) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const me = await membership(database, data.partyId, context.user.id);
    if (!me) return { ok: false, error: "أنت مش في الغرفة دي." };

    const query =
      data.scope === "team"
        ? { party_id: data.partyId, scope: "team", team: me.team || "A" }
        : { party_id: data.partyId, scope: "room" };

    const rows = asList(await database.entities.PartyMessage.filter(query));
    const messages = rows
      .sort((a, b) => new Date(a.created_date || 0).getTime() - new Date(b.created_date || 0).getTime())
      .slice(-60)
      .map((row) => ({
        id: row.id,
        name: row.name || "لاعب",
        text: row.text || "",
        isBot: !!row.is_bot,
        mine: row.user_id === context.user.id,
      }));

    return { ok: true, messages };
  });

export const sendPartyMessage = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string(), text: z.string().min(1).max(200), scope: z.enum(["room", "team"]) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const me = await membership(database, data.partyId, context.user.id);
    if (!me) return { ok: false, error: "أنت مش في الغرفة دي." };

    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party) return { ok: false, error: "الغرفة اتقفلت." };

    const text = String(data.text || "").replace(/\s+/g, " ").trim().slice(0, 140);
    if (!text) return { ok: false, error: "اكتب رسالة الأول." };

    await database.entities.PartyMessage.create({
      party_id: data.partyId,
      scope: data.scope,
      team: data.scope === "team" ? me.team || "A" : "none",
      user_id: me.user_id,
      name: me.name,
      text,
      is_bot: false,
    });

    // المنافس الافتراضي يرد في شات فريقه فقط
    if (data.scope === "team" && Math.random() < 0.65) {
      const bots = asList(
        await database.entities.PartyPlayer.filter({ party_id: data.partyId, is_bot: true, team: me.team || "A" }),
      );
      if (bots.length) {
        const bot = bots[Math.floor(Math.random() * bots.length)];
        await database.entities.PartyMessage.create({
          party_id: data.partyId,
          scope: "team",
          team: me.team || "A",
          user_id: bot.user_id,
          name: bot.name,
          text: botChatLine(party.mode, party.phase),
          is_bot: true,
        });
      }
    }

    return { ok: true };
  });