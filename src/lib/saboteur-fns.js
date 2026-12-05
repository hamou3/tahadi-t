import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { getMembership, iso, touchRoom } from "@/lib/game-fns";
import { grantXp } from "@/lib/progression";

const db = (context) => context.getBase44().asServiceRole;
const asList = (value) => (Array.isArray(value) ? value : value?.items ?? []);
const SABOTAGE_SECONDS = 12;
const SABOTAGE_PER_MATCH = 3;
const REWARD_CAUGHT_TEAM = 40;
const REWARD_CAUGHT_OTHER = 20;
const REWARD_ESCAPED = 60;

/** تعمية مؤقتة لمعلومة زميل: عملية التخريب الوحيدة المسموحة، ولا تمس الإجابات أو النتائج. */
export async function applySabotage(database, { roomId, userId, targetPlayerId }) {
  const room = await database.entities.Room.get(roomId).catch(() => null);
  if (!room) return { ok: false, error: "الغرفة غير موجودة." };
  if (room.status !== "playing") return { ok: false, error: "التخريب يعمل داخل المباراة فقط." };
  if (!room.saboteur_enabled || !room.saboteur_user_id) {
    return { ok: false, error: "نمط المخرب غير مفعّل في هذه الغرفة." };
  }

  const { players, me } = await getMembership(database, room.id, userId);
  if (!me || me.user_id !== room.saboteur_user_id) return { ok: false, error: "هذه القدرة للمخرب وحده." };

  const target = players.find((player) => player.id === targetPlayerId);
  if (!target || target.user_id === me.user_id) return { ok: false, error: "اختر زميلاً في فريقك." };
  if (target.team !== me.team) return { ok: false, error: "التخريب داخل فريقك فقط." };
  if (target.is_bot) return { ok: false, error: "لا يمكن تخريب منافس افتراضي." };

  const round = Number(room.current_round || 0);
  const duration = Number(room.round_duration_sec || 60);
  const endsAt = new Date(room.round_started_at).getTime() + duration * 1000;
  if (Date.now() > endsAt) return { ok: false, error: "انتهى وقت هذه الجولة." };

  const rows = asList(await database.entities.Sabotage.filter({ room_id: room.id }));
  const mine = rows.filter((row) => row.actor_user_id === me.user_id);
  if (mine.some((row) => Number(row.round_index) === round)) {
    return { ok: false, error: "تخريب واحد فقط في الجولة الواحدة." };
  }
  if (mine.length >= SABOTAGE_PER_MATCH) {
    return { ok: false, error: "استنفدت عمليات التخريب في هذه المباراة." };
  }

  const until = new Date(Date.now() + SABOTAGE_SECONDS * 1000).toISOString();
  await database.entities.RoomPlayer.update(target.id, { piece_hidden_until: until });
  await database.entities.Sabotage.create({
    room_id: room.id,
    round_index: round,
    actor_user_id: me.user_id,
    target_player_id: target.id,
    target_user_id: target.user_id,
    kind: "blackout",
    until,
  });
  await touchRoom(database, room.id);
  return { ok: true, until, targetName: target.name };
}

/** تصويت نهاية المباراة: يكتمل بإجماع اللاعبين البشريين ثم تُعلن الهوية وتُمنح المكافآت مرة واحدة. */
export async function applySaboteurVote(database, { roomId, userId, targetUserId }) {
  const room = await database.entities.Room.get(roomId).catch(() => null);
  if (!room) return { ok: false, error: "الغرفة غير موجودة." };
  if (room.status !== "finished") return { ok: false, error: "التصويت يبدأ بعد انتهاء المباراة." };
  if (!room.saboteur_enabled || !room.saboteur_user_id) {
    return { ok: false, error: "لا يوجد مخرب في هذه المباراة." };
  }
  if (room.saboteur_revealed) return { ok: false, error: "انتهى التصويت وأُعلنت النتيجة." };

  const { players, me } = await getMembership(database, room.id, userId);
  if (!me || me.is_bot) return { ok: false, error: "لست لاعباً بشرياً في هذه الغرفة." };
  if (me.is_referee) return { ok: false, error: "الحكم لا يشارك في التصويت." };
  if (targetUserId === me.user_id) return { ok: false, error: "لا يمكنك التصويت لنفسك." };

  const humans = players.filter((player) => !player.is_bot && !player.is_referee);
  const target = humans.find((player) => player.user_id === targetUserId);
  if (!target) return { ok: false, error: "اختر لاعباً من الغرفة." };

  const votes = asList(await database.entities.SaboteurVote.filter({ room_id: room.id }));
  if (votes.some((vote) => vote.voter_user_id === me.user_id)) {
    return { ok: false, error: "سجّلت صوتك بالفعل." };
  }

  const record = await database.entities.SaboteurVote.create({
    room_id: room.id,
    voter_user_id: me.user_id,
    voter_name: me.name,
    target_user_id: target.user_id,
    target_name: target.name,
  });

  const allVotes = [...votes, record];
  let closed = null;
  if (allVotes.length >= humans.length) {
    closed = await closeVote(database, { room, players, humans, votes: allVotes });
  }
  await touchRoom(database, room.id);
  return { ok: true, closed };
}

async function closeVote(database, { room, players, humans, votes }) {
  const counts = new Map();
  for (const vote of votes) counts.set(vote.target_user_id, (counts.get(vote.target_user_id) || 0) + 1);

  let topId = "";
  let topCount = 0;
  let tie = false;
  for (const [userId, count] of counts) {
    if (count > topCount) {
      topId = userId;
      topCount = count;
      tie = false;
    } else if (count === topCount) {
      tie = true;
    }
  }
  const caught = !!topId && !tie && topId === room.saboteur_user_id;
  const saboteur = players.find((player) => player.user_id === room.saboteur_user_id) || null;

  if (!room.saboteur_rewarded) {
    if (caught) {
      const hunters = new Set(
        votes.filter((vote) => vote.target_user_id === room.saboteur_user_id).map((vote) => vote.voter_user_id),
      );
      for (const player of humans) {
        if (player.user_id === room.saboteur_user_id) continue;
        await grantXp(database, {
          userId: player.user_id,
          name: player.name,
          avatar: player.avatar_url,
          amount: player.team === saboteur?.team ? REWARD_CAUGHT_TEAM : REWARD_CAUGHT_OTHER,
          achievementIds: hunters.has(player.user_id) ? ["saboteur_hunter"] : [],
        });
      }
    } else if (saboteur) {
      await grantXp(database, {
        userId: saboteur.user_id,
        name: saboteur.name,
        avatar: saboteur.avatar_url,
        amount: REWARD_ESCAPED,
        achievementIds: ["saboteur_ghost"],
      });
    }
  }

  await database.entities.Room.update(room.id, {
    saboteur_revealed: true,
    saboteur_caught: caught,
    saboteur_rewarded: true,
    sync_tick: Number(room.sync_tick || 0) + 1,
    last_activity: iso(),
  });

  return { caught, saboteurName: saboteur?.name || "", votes: votes.length };
}

export const useSabotage = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ roomId: z.string(), targetPlayerId: z.string() }))
  .handler(({ data, context }) =>
    applySabotage(db(context), { roomId: data.roomId, userId: context.user.id, targetPlayerId: data.targetPlayerId }),
  );

export const castSaboteurVote = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ roomId: z.string(), targetUserId: z.string() }))
  .handler(({ data, context }) =>
    applySaboteurVote(db(context), { roomId: data.roomId, userId: context.user.id, targetUserId: data.targetUserId }),
  );