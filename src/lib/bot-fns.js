import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { applyRoster, getMembership, iso, touchRoom } from "@/lib/game-fns";
import { BOT_PERSONAS, personaByKey } from "@/lib/bot-personas";
import { SOLVER_SCHEMA, botDelaySec, buildSolverPrompt, sanitizeBotAnswer, visiblePieces } from "@/lib/bot-brain";
import { askJson } from "@/lib/llm.server";

const db = (context) => context.getBase44().asServiceRole;
const LEVELS = ["easy", "medium", "hard", "legendary"];

async function createBotRecord(database, room, team, levelChoice, usedKeys) {
  const persona =
    BOT_PERSONAS.find((entry) => !usedKeys.has(entry.key)) ||
    BOT_PERSONAS[usedKeys.size % BOT_PERSONAS.length];
  usedKeys.add(persona.key);
  const level = LEVELS.includes(levelChoice) ? levelChoice : persona.level;
  return database.entities.RoomPlayer.create({
    room_id: room.id,
    user_id: `bot:${room.id}:${persona.key}`,
    name: persona.name,
    team,
    slot: 0,
    is_host: false,
    is_captain: false,
    is_bot: true,
    bot_level: level,
    bot_persona: persona.key,
    bot_avatar: persona.avatar,
    bot_style: persona.style,
    last_seen: iso(),
    joined_at: iso(),
  });
}

// إضافة منافسين افتراضيين إلى الغرفة بنفس مقاعد اللاعبين، أو ترتيب مباراة فردية.
export const addBots = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      roomId: z.string(),
      count: z.number().int().min(1).max(6).optional(),
      level: z.enum(["mixed", "easy", "medium", "hard", "legendary"]),
      solo: z.boolean().optional(),
      fill: z.boolean().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const database = db(context);
    const room = await database.entities.Room.get(data.roomId).catch(() => null);
    if (!room) return { ok: false, error: "الغرفة غير موجودة." };
    if (room.status !== "waiting") return { ok: false, error: "لا يمكن إضافة منافسين بعد بدء المباراة." };

    const { players, me } = await getMembership(database, room.id, context.user.id);
    if (!me?.is_host) return { ok: false, error: "منشئ الغرفة فقط يمكنه إضافة المنافسين الافتراضيين." };

    const teamSize = Number(room.team_size || 2);
    const usedKeys = new Set(players.filter((player) => player.is_bot).map((player) => player.bot_persona));
    let next = players;

    if (data.solo) {
      const referees = players.filter((player) => player.is_referee);
      const humans = players.filter((player) => !player.is_bot && !player.is_referee);
      if (!humans.length) return { ok: false, error: "لا يوجد لاعب بشري في الغرفة." };
      await Promise.all(players.filter((player) => player.is_bot).map((bot) => database.entities.RoomPlayer.delete(bot.id)));
      const created = [];
      for (let index = 0; index < teamSize; index += 1) {
        created.push(await createBotRecord(database, room, "B", data.level, usedKeys));
      }
      next = [
        ...referees,
        ...humans.map((player) => ({ ...player, team: "A", is_captain: player.id === me.id })),
        ...created,
      ];
    } else if (data.fill) {
      // إكمال الغرفة: نوزّع اللاعبين غير الموزّعين أولاً، ثم نملأ كل مقعد ناقص بمنافس افتراضي.
      const counts = {
        A: players.filter((player) => player.team === "A").length,
        B: players.filter((player) => player.team === "B").length,
      };
      const pending = players.filter(
        (player) => !player.is_referee && player.team !== "A" && player.team !== "B",
      );
      const rosterCount = players.filter((player) => !player.is_referee).length;
      const empty = Math.max(0, teamSize * 2 - rosterCount);
      if (!pending.length && empty === 0) return { ok: false, error: "الغرفة مكتملة بالفعل." };

      const seatFor = () => {
        if (counts.A < teamSize && counts.A <= counts.B) return "A";
        if (counts.B < teamSize) return "B";
        if (counts.A < teamSize) return "A";
        return "";
      };

      const assigned = new Map();
      for (const player of pending) {
        const team = seatFor();
        if (!team) break;
        counts[team] += 1;
        assigned.set(player.id, team);
      }
      const roster = players.map((player) =>
        assigned.has(player.id) ? { ...player, team: assigned.get(player.id) } : player,
      );

      const created = [];
      for (let index = 0; index < empty; index += 1) {
        const team = seatFor();
        if (!team) break;
        counts[team] += 1;
        created.push(await createBotRecord(database, room, team, data.level, usedKeys));
      }
      next = [...roster, ...created];
    } else {
      const rosterCount = players.filter((player) => !player.is_referee).length;
      const empty = Math.max(0, teamSize * 2 - rosterCount);
      const wanted = Math.min(data.count ?? teamSize, empty);
      if (!wanted) return { ok: false, error: "لا توجد مقاعد فارغة. أزل لاعباً أو منافساً افتراضياً أولاً." };

      const hostTeam = me.team === "B" ? "B" : "A";
      const otherTeam = hostTeam === "A" ? "B" : "A";
      const counts = {
        A: players.filter((player) => player.team === "A").length,
        B: players.filter((player) => player.team === "B").length,
      };
      const created = [];
      for (let index = 0; index < wanted; index += 1) {
        const team = counts[hostTeam] < teamSize ? hostTeam : otherTeam;
        if (counts[team] >= teamSize) break;
        counts[team] += 1;
        created.push(await createBotRecord(database, room, team, data.level, usedKeys));
      }
      next = [...players, ...created];
    }

    await applyRoster(database, room.id, next);
    await database.entities.Room.update(room.id, {
      players_count: next.length,
      sync_tick: Number(room.sync_tick || 0) + 1,
      last_activity: iso(),
    });
    return { ok: true, players: next.length };
  });

export const clearBots = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ roomId: z.string() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const room = await database.entities.Room.get(data.roomId).catch(() => null);
    if (!room) return { ok: false, error: "الغرفة غير موجودة." };
    if (room.status !== "waiting") return { ok: false, error: "لا يمكن تغيير المنافسين بعد بدء المباراة." };

    const { players, me } = await getMembership(database, room.id, context.user.id);
    if (!me?.is_host) return { ok: false, error: "منشئ الغرفة فقط يمكنه إدارة المنافسين." };

    const bots = players.filter((player) => player.is_bot);
    if (!bots.length) return { ok: true };
    await Promise.all(bots.map((bot) => database.entities.RoomPlayer.delete(bot.id)));
    const remaining = players.filter((player) => !player.is_bot);
    await applyRoster(database, room.id, remaining);
    await database.entities.Room.update(room.id, {
      players_count: remaining.length,
      sync_tick: Number(room.sync_tick || 0) + 1,
      last_activity: iso(),
    });
    return { ok: true };
  });

/**
 * تحضير إجابة كل منافس افتراضي للجولة الحالية من المعلومات التي يراها فقط.
 * الإجابة الصحيحة لا تُقرأ هنا ولا تُرسل للنموذج، والتحقق منها يحدث في الخادم وحده.
 */
export const runBots = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ roomId: z.string() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const room = await database.entities.Room.get(data.roomId).catch(() => null);
    if (!room || room.status !== "playing") return { ok: true, skipped: true };

    const { players, me } = await getMembership(database, room.id, context.user.id);
    if (!me) return { ok: false, error: "لست لاعباً في هذه الغرفة." };

    const round = Number(room.current_round || 0);
    const challengeId = room.challenge_ids?.[round];
    if (!challengeId) return { ok: true, skipped: true };

    const duration = Number(room.round_duration_sec || 60);
    const elapsed = (Date.now() - new Date(room.round_started_at).getTime()) / 1000;
    if (elapsed > duration - 2) return { ok: true, skipped: true };

    const now = Date.now();
    const bots = players.filter((player) => player.is_bot && (player.team === "A" || player.team === "B"));
    const todo = bots.filter((bot) => {
      if (Number(bot.bot_answer_round) !== round) return true;
      if (bot.bot_answer) return false;
      const claimedAt = bot.bot_planned_at ? new Date(bot.bot_planned_at).getTime() : 0;
      return !(now - claimedAt < 30000);
    });
    if (!todo.length) return { ok: true, pending: 0 };

    const challenge = await database.entities.Challenge.get(challengeId).catch(() => null);
    if (!challenge) return { ok: true, skipped: true };

    const solutions = await database.entities.ChallengeSolution.filter({ challenge_id: challenge.id });
    const pieces = solutions[0]?.pieces ?? [];

    // حجز الدور قبل التفكير حتى لا يكرر الخادم الحساب نفسه لعدة شاشات.
    await database.entities.RoomPlayer.bulkUpdate(
      todo.map((bot) => ({ id: bot.id, bot_answer_round: round, bot_answer: "", bot_planned_at: iso() })),
    );

    // تفكير المنافسين واحداً بعد الآخر حتى لا يتجاوز الطلب حدود الخدمة، وزمنه قصير.
    for (const bot of todo) {
      const persona = personaByKey(bot.bot_persona);
      const level = bot.bot_level || persona?.level || "medium";
      const teammates = players.filter((player) => player.team === bot.team);
      const visible = visiblePieces({
        level,
        pieces,
        mySlot: Number(bot.slot || 1),
        teammateSlots: teammates.map((player) => ({ slot: Number(player.slot || 1), name: player.name })),
      });
      const delay = botDelaySec({
        level,
        personaKey: bot.bot_persona,
        roomId: room.id,
        roundIndex: round,
        durationSec: duration,
      });

      let answer = "";
      if (visible.length) {
        const images = challenge.piece_type === "image"
          ? visible.map((piece) => piece.text).filter((text) => /^https?:\/\//.test(text))
          : [];
        const prompt = buildSolverPrompt({
          type: challenge.type,
          prompt: challenge.prompt,
          answerType: challenge.answer_type || "text",
          level,
          personaName: bot.name,
          personaStyle: bot.bot_style || persona?.style || "",
          pieces: visible,
        });
        for (let attempt = 0; attempt < 2 && !answer; attempt += 1) {
          try {
            const result = await askJson(database, { prompt, schema: SOLVER_SCHEMA, images });
            answer = sanitizeBotAnswer(result?.answer, challenge.answer_type || "text");
          } catch {
            answer = "";
            await new Promise((resolve) => setTimeout(resolve, 900));
          }
        }
      }

      await database.entities.RoomPlayer.update(bot.id, {
        bot_answer: answer,
        bot_answer_round: round,
        bot_delay_sec: delay,
        bot_planned_at: iso(),
      }).catch(() => null);
    }

    await touchRoom(database, room.id);
    return { ok: true, planned: todo.length };
  });