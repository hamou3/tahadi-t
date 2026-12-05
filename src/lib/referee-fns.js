import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { getMembership, iso, stepRound } from "@/lib/game-fns";
import { logEvent } from "@/lib/match-events";

const db = (context) => context.getBase44().asServiceRole;

async function hostRoom(database, roomId, userId) {
  const room = await database.entities.Room.get(roomId).catch(() => null);
  if (!room) return { error: "الغرفة غير موجودة." };
  if (room.status !== "waiting") return { error: "لا يمكن تغيير الحكم بعد بدء المباراة." };
  const { players, me } = await getMembership(database, room.id, userId);
  if (!me) return { error: "لست لاعباً في هذه الغرفة." };
  if (!me.is_host) return { error: "منشئ الغرفة فقط يمكنه إدارة الحكم." };
  return { room, players, me };
}

async function syncRoom(database, room, patch) {
  await database.entities.Room.update(room.id, {
    ...patch,
    sync_tick: Number(room.sync_tick || 0) + 1,
    last_activity: iso(),
  });
}

// تفعيل أو إيقاف وضع الحكم قبل بدء المباراة. عند التفعيل يصبح منشئ الغرفة هو الحكم افتراضياً.
export const setRefereeMode = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ roomId: z.string(), enabled: z.boolean() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const check = await hostRoom(database, data.roomId, context.user.id);
    if (check.error) return { ok: false, error: check.error };

    const { room, players, me } = check;
    const current = players.find((player) => player.is_referee) || null;

    if (!data.enabled) {
      if (current) {
        await database.entities.RoomPlayer.update(current.id, { is_referee: false });
      }
      await syncRoom(database, room, { referee_enabled: false, referee_player_id: "", referee_user_id: "" });
      await logEvent(database, {
        roomId: room.id,
        kind: "referee",
        message: "أُوقف وضع الحكم",
        actorUserId: context.user.id,
        actorName: me.name,
      });
      return { ok: true };
    }

    const target = current || me;
    const cleared = players.filter((player) => player.is_referee && player.id !== target.id);
    if (cleared.length) {
      await database.entities.RoomPlayer.bulkUpdate(cleared.map((player) => ({ id: player.id, is_referee: false })));
    }
    await database.entities.RoomPlayer.update(target.id, {
      is_referee: true,
      team: "none",
      slot: 0,
      is_captain: false,
    });
    await syncRoom(database, room, {
      referee_enabled: true,
      referee_player_id: target.id,
      referee_user_id: target.user_id,
    });
    await logEvent(database, {
      roomId: room.id,
      kind: "referee",
      message: `${target.name} حكم المباراة`,
      actorUserId: context.user.id,
      actorName: me.name,
    });
    return { ok: true };
  });

// تسليم التحكيم للاعب آخر قبل بدء المباراة: يخرج من فريقه ولا يُحسب ضمن اللاعبين.
export const setReferee = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ roomId: z.string(), playerId: z.string() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const check = await hostRoom(database, data.roomId, context.user.id);
    if (check.error) return { ok: false, error: check.error };

    const { room, players, me } = check;
    const target = players.find((player) => player.id === data.playerId);
    if (!target) return { ok: false, error: "اللاعب غير موجود في هذه الغرفة." };
    if (target.is_bot) return { ok: false, error: "المنافس الافتراضي لا يمكن أن يكون حكماً." };

    const cleared = players.filter((player) => player.is_referee && player.id !== target.id);
    if (cleared.length) {
      await database.entities.RoomPlayer.bulkUpdate(cleared.map((player) => ({ id: player.id, is_referee: false })));
    }
    await database.entities.RoomPlayer.update(target.id, {
      is_referee: true,
      team: "none",
      slot: 0,
      is_captain: false,
    });
    await syncRoom(database, room, {
      referee_enabled: true,
      referee_player_id: target.id,
      referee_user_id: target.user_id,
    });
    await logEvent(database, {
      roomId: room.id,
      kind: "referee",
      message: `${target.name} حكم المباراة`,
      actorUserId: context.user.id,
      actorName: me.name,
    });
    return { ok: true };
  });

/**
 * إنهاء الجولة والانتقال للتالية من شاشة الحكم.
 * الحكم لا يعدّل النتيجة: الفريق الفائز يبقى ما اعتمده الخادم من إجابات محقّقة.
 */
export const refereeEndRound = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ roomId: z.string(), expectedRound: z.number().int() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const room = await database.entities.Room.get(data.roomId).catch(() => null);
    if (!room) return { ok: false, error: "الغرفة غير موجودة." };
    if (room.status !== "playing") return { ok: false, error: "لا توجد جولة جارية." };
    if (Number(room.current_round) !== data.expectedRound) return { ok: true, already: true };

    const { me } = await getMembership(database, room.id, context.user.id);
    if (!me?.is_referee) return { ok: false, error: "هذا الإجراء للحكم فقط." };

    await logEvent(database, {
      roomId: room.id,
      roundIndex: Number(room.current_round),
      kind: "referee_action",
      message: `الحكم ${me.name} أنهى الجولة ${Number(room.current_round) + 1}`,
      actorUserId: context.user.id,
      actorName: me.name,
    });

    return stepRound(database, room);
  });