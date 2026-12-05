import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { getMembership } from "@/lib/game-fns";

const db = (context) => context.getBase44().asServiceRole;
const asList = (value) => (Array.isArray(value) ? value : value?.items ?? []);
const MESSAGE_LIMIT = 120;

function toPublic(message) {
  return {
    id: message.id,
    playerId: message.player_id || "",
    name: message.player_name || "لاعب",
    avatarUrl: message.avatar_url || "",
    text: message.text || "",
    team: message.team || "none",
    createdAt: message.created_date || "",
  };
}

const inTeam = (me) => me?.team === "A" || me?.team === "B";

/**
 * قراءة الرسائل: العضوية تُتحقق قبل الاستدعاء، وشات الفريق يُقرأ فقط
 * برسائل الفريق المسجّل للاعب في قاعدة البيانات.
 */
export async function loadRoomMessages(database, { room, me, scope }) {
  if (!me) return { ok: false, error: "لست لاعباً في هذه الغرفة." };
  if (scope === "team" && !inTeam(me)) {
    return { ok: true, messages: [], canSend: false, error: "لست في فريق بعد، لا يمكنك فتح شات الفريق." };
  }

  const query =
    scope === "team"
      ? { room_id: room.id, scope: "team", team: me.team }
      : { room_id: room.id, scope: "room" };
  const rows = asList(await database.entities.RoomMessage.filter(query, { sort: "-created_date", limit: MESSAGE_LIMIT }));

  return {
    ok: true,
    messages: [...rows].reverse().map(toPublic),
    canSend: room.status !== "finished",
    error: "",
  };
}

/**
 * إرسال رسالة: الاسم والفريق يُقرآن من سجل اللاعب في الخادم لا من المتصفح،
 * فلا يمكن انتحال اسم لاعب آخر ولا الكتابة في شات فريق منافس.
 */
export async function saveRoomMessage(database, { room, me, scope, text }) {
  if (!me) return { ok: false, error: "لست لاعباً في هذه الغرفة." };
  if (room.status === "finished") return { ok: false, error: "انتهت المباراة وأُغلق الشات." };
  if (scope === "team" && !inTeam(me)) return { ok: false, error: "لست في فريق بعد." };

  const created = await database.entities.RoomMessage.create({
    room_id: room.id,
    scope,
    team: scope === "team" ? me.team : "none",
    player_id: me.id,
    player_name: me.name,
    avatar_url: me.avatar_url || "",
    text: String(text).slice(0, 300),
  });

  return { ok: true, message: toPublic(created) };
}

export const listMessages = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ roomId: z.string(), scope: z.enum(["room", "team"]) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const room = await database.entities.Room.get(data.roomId).catch(() => null);
    if (!room) return { ok: false, error: "الغرفة غير موجودة." };

    const { me } = await getMembership(database, room.id, context.user.id);
    return loadRoomMessages(database, { room, me, scope: data.scope });
  });

export const sendMessage = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      roomId: z.string(),
      scope: z.enum(["room", "team"]),
      text: z.string().trim().min(1).max(300),
    }),
  )
  .handler(async ({ data, context }) => {
    const database = db(context);
    const room = await database.entities.Room.get(data.roomId).catch(() => null);
    if (!room) return { ok: false, error: "الغرفة غير موجودة." };

    const { me } = await getMembership(database, room.id, context.user.id);
    return saveRoomMessage(database, { room, me, scope: data.scope, text: data.text });
  });