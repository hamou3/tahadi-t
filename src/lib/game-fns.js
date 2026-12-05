import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { formatClock, isAnswerCorrect, normalizeAnswer } from "@/lib/answer-utils";
import { displayName } from "@/lib/user-name";
import { awardMatchProgress } from "@/lib/progression";
import { logEvent } from "@/lib/match-events";
import { buildRefereeState } from "@/lib/referee-state";
import { postBotChat } from "@/lib/bot-chat";
import { ensureFreshPool } from "@/lib/challenge-gen.server";

const DEFAULT_ROUNDS = 5;
const ROUND_SECONDS = 60;
const FREEZE_SECONDS = 5;
// مهلة قصيرة بعد أول إجابة صحيحة تتيح للفريق الآخر اللحاق قبل إغلاق الجولة.
const SOLVE_GRACE_MS = 6000;
const POWER_KEYS = ["freeze", "hint", "reveal", "attempt", "double"];
const TEAM_LABELS = { A: "الفريق البنفسجي", B: "الفريق الأزرق" };

/** اسم الفريق في الغرفة: ما كتبه أول لاعب أو اسم التيم المرتبط، وإلا الاسم الافتراضي. */
export function teamLabel(room, team) {
  const custom = team === "A" ? room?.team_a_name : room?.team_b_name;
  return String(custom || "").trim() || TEAM_LABELS[team] || "فريق";
}

/**
 * التيم المرتبط: إن صار لاعبان من نفس التيم في فريق واحد أُخذ اسم الفريق من التيم
 * وثُبّت فلا يتغيّر. الفرق غير المرتبطة يبقى اسمها كما كتبه أول لاعب.
 */
export async function applySquadNames(database, room, players) {
  const seated = players.filter(
    (player) => !player.is_bot && !player.is_referee && (player.team === "A" || player.team === "B"),
  );
  if (seated.length < 2) return room;
  const squads = asList(await database.entities.Squad.list("-created_date", 100));
  if (!squads.length) return room;

  const updates = {};
  for (const team of ["A", "B"]) {
    if (team === "A" ? room.team_a_squad_id : room.team_b_squad_id) continue;
    const members = seated.filter((player) => player.team === team);
    const match = squads.find(
      (squad) => members.filter((player) => (squad.member_ids || []).includes(player.user_id)).length >= 2,
    );
    if (!match) continue;
    if (team === "A") {
      updates.team_a_squad_id = match.id;
      updates.team_a_name = match.name;
    } else {
      updates.team_b_squad_id = match.id;
      updates.team_b_name = match.name;
    }
  }
  if (!Object.keys(updates).length) return room;
  await database.entities.Room.update(room.id, updates);
  return { ...room, ...updates };
}

// أول لاعب بشري يدخل الفريق هو من يكتب اسمه، ما دام الفريق غير مرتبط بتيم مسجّل.
function namingTeam(room, me, players) {
  if (room.status !== "waiting" || (me.team !== "A" && me.team !== "B")) return "";
  if (me.team === "A" ? room.team_a_squad_id : room.team_b_squad_id) return "";
  const first = players
    .filter((player) => player.team === me.team && !player.is_bot && !player.is_referee)
    .sort((a, b) => new Date(a.joined_at || 0).getTime() - new Date(b.joined_at || 0).getTime())[0];
  return first && first.id === me.id ? me.team : "";
}

export const iso = () => new Date().toISOString();
const db = (context) => context.getBase44().asServiceRole;
const asList = (value) => (Array.isArray(value) ? value : value?.items ?? []);

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const TEAM_ORDER = { A: 0, B: 1, none: 2 };

function cleanNickname(value, fallback) {
  const text = String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 20);
  if (text.length >= 2) return text;
  return String(fallback || "لاعب").slice(0, 20);
}

function rosterOrder(players) {
  return [...players].sort((a, b) => {
    const teamA = TEAM_ORDER[a.team] ?? 2;
    const teamB = TEAM_ORDER[b.team] ?? 2;
    if (teamA !== teamB) return teamA - teamB;
    return new Date(a.joined_at || 0).getTime() - new Date(b.joined_at || 0).getTime();
  });
}

function slotMap(players) {
  const counters = { A: 0, B: 0 };
  const slots = new Map();
  for (const player of rosterOrder(players)) {
    if (player.team === "A" || player.team === "B") {
      counters[player.team] += 1;
      slots.set(player.id, counters[player.team]);
    } else {
      slots.set(player.id, 0);
    }
  }
  return slots;
}

export async function touchRoom(database, roomId) {
  const room = await database.entities.Room.get(roomId).catch(() => null);
  if (!room) return;
  await database.entities.Room.update(roomId, {
    sync_tick: Number(room.sync_tick || 0) + 1,
    last_activity: iso(),
  });
}

// يعيد ترقيم اللاعبين داخل فرقهم ثم يخبر الشاشات المفتوحة بالتحديث.
export async function applyRoster(database, roomId, players) {
  const slots = slotMap(players);
  await database.entities.RoomPlayer.bulkUpdate(
    players.map((player) => ({
      id: player.id,
      team: player.team,
      slot: slots.get(player.id),
      is_captain: !!player.is_captain,
    })),
  );
  await touchRoom(database, roomId);
}

async function requireHost(database, roomId, userId) {
  const room = await database.entities.Room.get(roomId).catch(() => null);
  if (!room) return { error: "الغرفة غير موجودة." };
  const { players, me } = await getMembership(database, roomId, userId);
  if (!me) return { error: "لست لاعباً في هذه الغرفة." };
  if (!me.is_host) return { error: "منشئ الغرفة فقط يمكنه إدارة الفرق." };
  if (room.status !== "waiting") return { error: "لا يمكن تغيير الفرق بعد بدء المباراة." };
  return { room, players, me };
}

const DIFFICULTY_ORDER = { easy: 0, medium: 1, hard: 2, expert: 3 };

// لغز صالح للعب: معتمد من المراجعة ومتاح. الألغاز القديمة بلا حالة تُعدّ معتمدة.
function isPlayable(challenge) {
  if (challenge.is_active === false) return false;
  return (challenge.review_status || "approved") === "approved";
}

/**
 * معلومات مساعدة تُحسب في الخادم ولا تكشف الإجابة نفسها:
 * التلميح يعطي ملاحظة اللغز أو شكل الإجابة، وكشف المعلومة المخفية يعطي مداها أو بدايتها.
 */
function buildInsight(solution, challenge, kind) {
  const answer = normalizeAnswer(solution?.answer ?? "");
  const note = String(solution?.note ?? "").trim();
  const numeric =
    challenge?.answer_type === "number" || challenge?.answer_type === "player" || /^[0-9]+$/.test(answer);
  const length = answer.length;
  if (!length) return "لا توجد معلومات إضافية عن هذا التحدي.";

  if (kind === "hint") {
    if (note) return note.slice(0, 200);
    return numeric ? `الإجابة عدد صحيح من ${length} خانة.` : `الإجابة تتكوّن من ${length} حرفاً.`;
  }

  if (numeric) {
    const value = Number(answer);
    if (!Number.isNaN(value)) {
      const low = Math.max(0, Math.floor(value / 10) * 10);
      return `الإجابة محصورة بين ${low} و ${low + 10}.${note ? ` ${note.slice(0, 140)}` : ""}`;
    }
    return `الإجابة مكتوبة بالأرقام فقط.${note ? ` ${note.slice(0, 140)}` : ""}`;
  }

  const first = Array.from(answer)[0] ?? "";
  return `الإجابة تبدأ بـ «${first}» وعدد أحرفها ${length}.${note ? ` ${note.slice(0, 140)}` : ""}`;
}

// اختيار جولات المباراة: نوع مختلف عن الجولة السابقة، تدرّج في الصعوبة،
// والأقل استخداماً أولاً حتى لا يتكرر اللغز نفسه في مباريات متتابعة.
function pickChallenges(challenges, teamSize, count, seenIds = new Set()) {
  const eligible = challenges.filter(
    (c) =>
      isPlayable(c) && Number(c.players_min ?? 2) <= teamSize && Number(c.players_max ?? 3) >= teamSize,
  );
  // الألغاز اللي اللاعبين الحاليين شافوها قبل كده بتروح الآخر، فالناس الجديدة
  // بتاخد أسئلة جديدة، ونفس الناس مش بيتكرر لهم اللغز.
  const pool = shuffle(eligible).sort(
    (a, b) =>
      Number(seenIds.has(a.id)) - Number(seenIds.has(b.id)) ||
      Number(a.times_used || 0) - Number(b.times_used || 0),
  );
  const picked = [];
  let lastType = "";
  for (let round = 0; round < count; round += 1) {
    const unused = pool.filter((challenge) => !picked.includes(challenge));
    if (!unused.length) break;
    const fresh = unused.filter((challenge) => challenge.type !== lastType);
    const candidates = fresh.length ? fresh : unused;
    const target = Math.min(3, Math.floor((round * 4) / Math.max(1, count)));
    const ordered = [...candidates].sort(
      (a, b) =>
        Math.abs(DIFFICULTY_ORDER[a.difficulty || "medium"] - target) -
        Math.abs(DIFFICULTY_ORDER[b.difficulty || "medium"] - target),
    );
    const choice = ordered[0];
    picked.push(choice);
    lastType = choice.type;
  }
  return picked;
}

/**
 * جاهزية الفرق لبدء المباراة. الغرفة البشرية تحتاج فريقين مكتملين تماماً،
 * والاستثناء الوحيد: فريق ناقص فيه لاعب بشري مقابل فريق مكتمل، بوجود منافسين افتراضيين،
 * حتى يستطيع لاعب وحدَه مواجهة فريق آلي كامل.
 */
export function rosterReadiness(teamSize, players) {
  const roster = players.filter((player) => !player.is_referee);
  const teamA = roster.filter((player) => player.team === "A");
  const teamB = roster.filter((player) => player.team === "B");
  if (teamA.length + teamB.length !== roster.length) {
    return { ready: false, error: "وزّع كل اللاعبين على الفريقين قبل بدء المباراة." };
  }
  const hasBot = roster.some((player) => player.is_bot);
  const full = (team) => team.length === teamSize;
  const botFilled = (team, other) =>
    hasBot && team.length >= 1 && team.some((player) => !player.is_bot) && full(other);
  const ready =
    (full(teamA) && full(teamB)) ||
    (full(teamA) && botFilled(teamB, teamA)) ||
    (full(teamB) && botFilled(teamA, teamB));
  if (ready) return { ready: true, error: "" };

  const required = teamSize * 2;
  if (roster.length < required) {
    return { ready: false, error: `بانتظار اكتمال اللاعبين: ${roster.length} من ${required}.` };
  }
  return { ready: false, error: "وزّع اللاعبين بالتساوي على الفريقين قبل بدء المباراة." };
}

async function closeRoomRecords(database, roomId) {
  const players = await database.entities.RoomPlayer.filter({ room_id: roomId });
  await Promise.all(players.map((p) => database.entities.RoomPlayer.delete(p.id)));
  await database.entities.Submission.deleteMany({ room_id: roomId }).catch(() => null);
  await database.entities.MatchResult.deleteMany({ room_id: roomId }).catch(() => null);
  await database.entities.Room.delete(roomId).catch(() => null);
}

export async function getMembership(database, roomId, userId) {
  const players = await database.entities.RoomPlayer.filter({ room_id: roomId });
  const mine = players.filter((player) => player.user_id === userId);
  if (mine.length > 1) {
    // انضمام مزدوج لنفس اللاعب: نُبقي أقدم مقعد ونحذف الباقي فلا يتكرر اللاعب ولا صوته.
    const [keep, ...extra] = mine.sort(
      (a, b) => new Date(a.joined_at || 0).getTime() - new Date(b.joined_at || 0).getTime(),
    );
    await Promise.all(extra.map((player) => database.entities.RoomPlayer.delete(player.id))).catch(() => null);
    const extraIds = new Set(extra.map((player) => player.id));
    return { players: players.filter((player) => !extraIds.has(player.id)), me: keep };
  }
  return { players, me: mine[0] ?? null };
}

// إن كان اللاعب داخل غرفة أخرى: تُغلق غرف الانتظار، وتُرفض المباريات الجارية.
async function releaseOtherRooms(database, userId) {
  const memberships = await database.entities.RoomPlayer.filter({ user_id: userId });
  for (const membership of memberships) {
    const room = await database.entities.Room.get(membership.room_id).catch(() => null);
    if (!room) {
      await database.entities.RoomPlayer.delete(membership.id);
      continue;
    }
    if (room.status === "playing") return room;
    if (room.status === "waiting") {
      if (membership.is_host) {
        await closeRoomRecords(database, room.id);
      } else {
        await database.entities.RoomPlayer.delete(membership.id);
        const remaining = await database.entities.RoomPlayer.filter({ room_id: room.id });
        await database.entities.Room.update(room.id, {
          players_count: remaining.length,
          sync_tick: Number(room.sync_tick || 0) + 1,
          last_activity: iso(),
        });
      }
    }
  }
  return null;
}

function summarizeTeam(submissions, roundPlan, openMode) {
  const byRound = new Map();
  for (const submission of submissions) {
    const entry = byRound.get(submission.round_index) ?? { correct: null, wrong: 0, penalty: 0 };
    if (submission.is_correct && !entry.correct) entry.correct = submission;
    if (!submission.is_correct) {
      entry.wrong += 1;
      entry.penalty += Number(submission.penalty_sec || 0);
    }
    byRound.set(submission.round_index, entry);
  }
  let totalTime = 0;
  let correctCount = 0;
  let wrongCount = 0;
  let penalty = 0;
  roundPlan.forEach((round, index) => {
    const entry = byRound.get(index);
    if (entry?.correct) {
      totalTime += Number(entry.correct.elapsed_sec || 0);
      correctCount += 1;
    } else if (!openMode) {
      // في الوضع المفتوح لا تُضاف مدة ثابتة لمن لم يحل، فيبقى الزمن المسجّل هو الزمن الفعلي فقط.
      totalTime += Number(round.duration_sec || 90);
    }
    if (entry) {
      wrongCount += entry.wrong;
      penalty += entry.penalty;
    }
  });
  return {
    total_time_sec: Math.round(totalTime + penalty),
    correct_count: correctCount,
    wrong_count: wrongCount,
    penalty_sec: Math.round(penalty),
  };
}

async function loadRoundPlan(database, room) {
  const ids = room.challenge_ids ?? [];
  const challenges = await Promise.all(ids.map((id) => database.entities.Challenge.get(id).catch(() => null)));
  return challenges.map((challenge) => ({
    id: challenge?.id ?? "",
    duration_sec: Number(challenge?.duration_sec || ROUND_SECONDS),
    title: challenge?.title ?? "",
    type: challenge?.type ?? "",
  }));
}

async function finishMatch(database, room) {
  // حماية من الإغلاق المزدوج: لو حُفظت النتيجة مرة لا تُكتب مرتين.
  const stored = await database.entities.MatchResult.filter({ room_id: room.id });
  if (stored.length) return stored.find((record) => record.is_winner)?.team ?? null;

  const submissions = await database.entities.Submission.filter({ room_id: room.id });
  const players = await database.entities.RoomPlayer.filter({ room_id: room.id });
  const roundPlan = await loadRoundPlan(database, room);
  const teams = ["A", "B"].map((team) => {
    const teamPlayers = players.filter((p) => p.team === team);
    const summary = summarizeTeam(
      submissions.filter((s) => s.team === team),
      roundPlan,
      room.timer_mode === "open",
    );
    return {
      team,
      team_label: teamLabel(room, team),
      player_names: teamPlayers.map((p) => p.name).join(" · "),
      players_count: teamPlayers.length,
      ...summary,
    };
  });

  const [first, second] = teams;
  const tie = first.correct_count === second.correct_count && first.total_time_sec === second.total_time_sec;
  let winner = null;
  if (!tie) {
    if (first.correct_count !== second.correct_count) {
      winner = first.correct_count > second.correct_count ? "A" : "B";
    } else {
      winner = first.total_time_sec <= second.total_time_sec ? "A" : "B";
    }
  }

  const finishedAt = iso();
  await Promise.all(
    teams.map((team) =>
      database.entities.MatchResult.create({
        room_id: room.id,
        room_code: room.code,
        team: team.team,
        team_label: team.team_label,
        player_names: team.player_names,
        players_count: team.players_count,
        total_time_sec: team.total_time_sec,
        correct_count: team.correct_count,
        wrong_count: team.wrong_count,
        penalty_sec: team.penalty_sec,
        rounds_total: roundPlan.length,
        is_winner: winner === team.team,
        finished_at: finishedAt,
      }),
    ),
  );

  await database.entities.Room.update(room.id, {
    status: "finished",
    finished_at: finishedAt,
    round_started_at: "",
    sync_tick: Number(room.sync_tick || 0) + 1,
    last_activity: finishedAt,
  });

  // خبرة ومستويات وإنجازات وسجل مباريات لكل لاعب بشري، مرة واحدة لهذه الغرفة.
  await awardMatchProgress(database, {
    room,
    players,
    submissions,
    roundPlan,
    winner,
    finishedAt,
    teamLabels: { A: teamLabel(room, "A"), B: teamLabel(room, "B") },
  }).catch(() => null);

  await logEvent(database, {
    roomId: room.id,
    roundIndex: roundPlan.length,
    kind: "match_end",
    message: winner ? `انتهت المباراة بفوز ${teamLabel(room, winner)}` : "انتهت المباراة بالتعادل",
  });

  return winner;
}

// الانتقال إلى الجولة التالية أو إنهاء المباراة، في مكان واحد لكل المسارات.
export async function stepRound(database, room) {
  // إعادة القراءة قبل التقدّم تمنع تجاوز جولة كاملة لو طلب أكثر من لاعب إغلاق الجولة معاً.
  const fresh = await database.entities.Room.get(room.id).catch(() => null);
  if (!fresh || fresh.status !== "playing") return { ok: true, already: true };
  if (Number(fresh.current_round) !== Number(room.current_round)) return { ok: true, already: true };

  const nextIndex = Number(fresh.current_round) + 1;
  await logEvent(database, {
    roomId: fresh.id,
    roundIndex: Number(fresh.current_round),
    kind: "round_end",
    message: `انتهت الجولة ${Number(fresh.current_round) + 1}`,
  });
  if (nextIndex >= Number(fresh.total_rounds || 0)) {
    await finishMatch(database, fresh);
    return { ok: true, finished: true };
  }

  const nextChallenge = await database.entities.Challenge.get(fresh.challenge_ids[nextIndex]).catch(() => null);
  const startedAt = iso();
  await logEvent(database, {
    roomId: fresh.id,
    roundIndex: nextIndex,
    kind: "round_start",
    message: `بداية الجولة ${nextIndex + 1}: ${nextChallenge?.title || ""}`,
  });
  await database.entities.Room.update(fresh.id, {
    current_round: nextIndex,
    round_started_at: startedAt,
    round_duration_sec: Number(nextChallenge?.duration_sec || ROUND_SECONDS),
    sync_tick: Number(fresh.sync_tick || 0) + 1,
    last_activity: startedAt,
  });
  return { ok: true, round: nextIndex };
}

export async function advanceIfReady(database, roomId, expectedRound) {
  const room = await database.entities.Room.get(roomId).catch(() => null);
  if (!room || room.status !== "playing") return { ok: true };
  if (Number(room.current_round) !== Number(expectedRound)) return { ok: true, already: true };

  // الوضع المفتوح: لا حدّ زمني للجولة، تُغلق عند أول إجابة صحيحة معتمدة أو بإنهاء منشئ الغرفة.
  if (room.timer_mode === "open") {
    const solved = await database.entities.Submission.filter({
      room_id: room.id,
      round_index: Number(room.current_round),
      is_correct: true,
    });
    if (!solved.length) return { ok: true, waiting: true };
    return stepRound(database, room);
  }

  const duration = Number(room.round_duration_sec || 90);
  const endsAt = new Date(room.round_started_at).getTime() + duration * 1000;

  // أول إجابة صحيحة تُنهي الجولة بعد مهلة قصيرة للفريق الآخر،
  // فلا ينتظر من أجاب حتى ينتهي مؤقت الجولة كاملاً.
  const solved = await database.entities.Submission.filter({
    room_id: room.id,
    round_index: Number(room.current_round),
    is_correct: true,
  });
  if (solved.length) {
    const firstSolvedAt = Math.min(...solved.map((row) => new Date(row.created_date).getTime()));
    if (Date.now() - firstSolvedAt < SOLVE_GRACE_MS) return { ok: true, waiting: true };
    return stepRound(database, room);
  }
  if (Date.now() < endsAt - 1200) return { ok: true, tooEarly: true };

  return stepRound(database, room);
}

/**
 * تسجيل إجابات المنافسين الافتراضيين في وقتها المحدد.
 * إجابة المنافس حُسبت مسبقاً من معلوماته وحدها، والتحقق منها يجري هنا في الخادم،
 * ثم تُحفظ كأي إجابة لاعب بشري بنفس المحاولات والجزاء.
 */
export async function materializeBots(database, room, players, preloaded) {
  const round = Number(room.current_round || 0);
  const bots = players.filter((player) => player.is_bot && (player.team === "A" || player.team === "B"));
  if (!bots.length) return false;

  // التحدي وحلّه يُقرآن مرة واحدة في getRoomState ويُمرَّران هنا، فلا تتكرر القراءة مع كل نبضة.
  const challenge = preloaded?.challenge ?? null;
  const solution = preloaded?.solution ?? null;
  if (!challenge || !solution) return false;

  const duration = Number(room.round_duration_sec || challenge.duration_sec || ROUND_SECONDS);
  const elapsed = (Date.now() - new Date(room.round_started_at).getTime()) / 1000;
  if (room.timer_mode !== "open" && elapsed > duration) return false;

  const submissions = await database.entities.Submission.filter({ room_id: room.id, round_index: round });
  const maxAttempts = Math.max(1, Number(challenge.max_attempts || 2));
  const role = challenge.answer_role || "any";
  const penalty = Number(challenge.penalty_sec ?? 15);
  let created = 0;
  let solved = false;

  for (const bot of bots) {
    if (Number(bot.bot_answer_round) !== round || !bot.bot_answer) continue;
    if (submissions.some((entry) => entry.user_id === bot.user_id)) continue;
    if (submissions.some((entry) => entry.team === bot.team && entry.is_correct)) continue;
    if (submissions.filter((entry) => entry.team === bot.team && !entry.is_correct).length >= maxAttempts) continue;
    const delay = Number(bot.bot_delay_sec || 0);
    if (elapsed < delay) continue;

    const teammates = players.filter((player) => player.team === bot.team);
    const designated =
      role === "captain"
        ? teammates.find((player) => player.is_captain)
        : role === "slot"
          ? teammates.find((player) => Number(player.slot) === Number(challenge.answer_slot || 1))
          : null;
    if (designated && designated.user_id !== bot.user_id) continue;

    const correct = isAnswerCorrect(solution, bot.bot_answer, challenge.answer_type || "text");
    const record = await database.entities.Submission.create({
      room_id: room.id,
      round_index: round,
      team: bot.team,
      user_id: bot.user_id,
      player_name: bot.name,
      challenge_id: challenge.id,
      answer: String(bot.bot_answer).slice(0, 160),
      is_correct: correct,
      elapsed_sec: Math.round(delay),
      penalty_sec: correct ? 0 : penalty,
    });
    submissions.push(record);
    created += 1;
    if (correct) solved = true;
  }

  const chatted = await postBotChat(database, room, players, { solution, round, elapsed, submissions });
  if (!created && !chatted) return false;
  await touchRoom(database, room.id);
  if (solved) await advanceIfReady(database, room.id, round).catch(() => null);
  return true;
}

export const createRoom = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      teamSize: z.number().int().min(2).max(3),
      rounds: z.number().int().min(1).max(9).optional(),
      nickname: z.string().max(24).optional(),
      powersEnabled: z.boolean().optional(),
      allowedPowers: z.array(z.enum(POWER_KEYS)).max(5).optional(),
      saboteurEnabled: z.boolean().optional(),
      timerMode: z.enum(["timed", "open"]).optional(),
      refereeEnabled: z.boolean().optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const database = db(context);
    const user = context.user;
    const busy = await releaseOtherRooms(database, user.id);
    if (busy) return { ok: false, error: "أنت في مباراة جارية. أكملها أولاً قبل إنشاء غرفة جديدة." };

    let code = "";
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const candidate = String(Math.floor(100000 + Math.random() * 900000));
      const existing = await database.entities.Room.filter({ code: candidate, status: { $in: ["waiting", "playing"] } });
      if (!existing.length) {
        code = candidate;
        break;
      }
    }
    if (!code) return { ok: false, error: "تعذّر إنشاء كود غرفة الآن. حاول مرة أخرى." };

    const playerName = cleanNickname(data.nickname, displayName(user, user.email || "لاعب"));
    const room = await database.entities.Room.create({
      code,
      status: "waiting",
      team_size: data.teamSize,
      rounds: data.rounds ?? DEFAULT_ROUNDS,
      players_count: 1,
      current_round: 0,
      total_rounds: 0,
      challenge_ids: [],
      round_started_at: "",
      round_duration_sec: 0,
      timer_mode: data.timerMode === "open" ? "open" : "timed",
      powers_enabled: !!data.powersEnabled && (data.allowedPowers?.length ?? 0) > 0,
      allowed_powers: data.powersEnabled ? data.allowedPowers ?? [] : [],
      saboteur_enabled: !!data.saboteurEnabled,
      saboteur_user_id: "",
      saboteur_revealed: false,
      saboteur_caught: false,
      saboteur_rewarded: false,
      referee_enabled: !!data.refereeEnabled,
      referee_player_id: "",
      referee_user_id: "",
      sync_tick: 1,
      last_activity: iso(),
    });

    const hostPlayer = await database.entities.RoomPlayer.create({
      room_id: room.id,
      user_id: user.id,
      name: playerName,
      avatar_url: user.avatar_url || "",
      team: "none",
      slot: 0,
      is_host: true,
      is_captain: false,
      is_referee: !!data.refereeEnabled,
      last_seen: iso(),
      joined_at: iso(),
    });

    // الحكم الافتراضي هو منشئ الغرفة، ويمكنه تسليم التحكيم للاعب آخر قبل بدء المباراة.
    if (data.refereeEnabled) {
      await database.entities.Room.update(room.id, {
        referee_player_id: hostPlayer.id,
        referee_user_id: user.id,
      });
      await logEvent(database, {
        roomId: room.id,
        kind: "referee",
        message: `${playerName} حكم المباراة`,
        actorUserId: user.id,
        actorName: playerName,
      });
    }

    return { ok: true, roomId: room.id, code };
  });

export const joinRoom = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({ code: z.string().trim().min(1).max(12), nickname: z.string().max(24).optional() }),
  )
  .handler(async ({ data, context }) => {
    const database = db(context);
    const user = context.user;
    // الأرقام العربية الهندية (٠-٩) مقبولة في الحقل، فتُحوّل قبل التحقق.
    const code = String(data.code || "")
      .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
      .replace(/[^0-9]/g, "");
    if (code.length !== 6) return { ok: false, error: "كود الغرفة يتكوّن من ٦ أرقام." };

    const found = await database.entities.Room.filter({ code, status: "waiting" });
    const room = found[0];
    if (!room) return { ok: false, error: "لا توجد غرفة مفتوحة بهذا الكود." };

    const { players, me } = await getMembership(database, room.id, user.id);
    if (me) return { ok: true, roomId: room.id };

    const seats = Number(room.team_size) * 2 + (room.referee_enabled ? 1 : 0);
    if (players.length >= seats) return { ok: false, error: "الغرفة ممتلئة بالكامل." };

    const busy = await releaseOtherRooms(database, user.id);
    if (busy && busy.id !== room.id) {
      return { ok: false, error: "أنت في مباراة جارية. أكملها أولاً قبل الانضمام لغرفة جديدة." };
    }

    const playerName = cleanNickname(data.nickname, displayName(user, user.email || "لاعب"));

    // عضو التيم المرتبط يجلس مع زميله في نفس الفريق إن وُجد مقعد فاضٍ فيه.
    const squads = asList(await database.entities.Squad.list("-created_date", 100));
    const mySquad = squads.find((entry) => (entry.member_ids || []).includes(user.id)) || null;
    let seat = "none";
    if (mySquad) {
      const teamSize = Number(room.team_size || 2);
      const mates = players.filter(
        (player) =>
          (mySquad.member_ids || []).includes(player.user_id) && (player.team === "A" || player.team === "B"),
      );
      seat =
        ["A", "B"].find(
          (team) =>
            mates.some((mate) => mate.team === team) &&
            players.filter((player) => player.team === team).length < teamSize,
        ) || "none";
    }

    const joined = await database.entities.RoomPlayer.create({
      room_id: room.id,
      user_id: user.id,
      name: playerName,
      avatar_url: user.avatar_url || "",
      team: seat,
      slot: 0,
      is_host: false,
      is_captain: false,
      last_seen: iso(),
      joined_at: iso(),
    });

    await database.entities.Room.update(room.id, {
      players_count: players.length + 1,
      sync_tick: Number(room.sync_tick || 0) + 1,
      last_activity: iso(),
    });

    if (seat !== "none") {
      const roster = [...players, joined];
      await applyRoster(database, room.id, roster);
      await applySquadNames(database, room, roster);
    }

    return { ok: true, roomId: room.id };
  });

export const leaveRoom = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ roomId: z.string() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const user = context.user;
    const room = await database.entities.Room.get(data.roomId).catch(() => null);
    if (!room) return { ok: true };
    const { players, me } = await getMembership(database, room.id, user.id);
    if (!me) return { ok: true };

    const playing = room.status === "playing";
    const humansLeft = players.filter(
      (player) => player.id !== me.id && !player.is_bot && !player.is_referee,
    );

    // منشئ الغرفة في الانتظار يغلقها. وداخل المباراة تُنقل الرئاسة لأقدم لاعب بشري
    // حتى يكمل الباقون، وإن لم يبقَ لاعب بشري تُغلق الغرفة.
    if (me.is_host) {
      if (!playing || !humansLeft.length) {
        await closeRoomRecords(database, room.id);
        return { ok: true, closed: true };
      }
      await database.entities.RoomPlayer.update(humansLeft[0].id, { is_host: true });
    }

    await database.entities.RoomPlayer.delete(me.id);
    if (me.is_referee) {
      await database.entities.Room.update(room.id, {
        referee_enabled: false,
        referee_player_id: "",
        referee_user_id: "",
      });
    }
    await database.entities.Room.update(room.id, {
      players_count: Math.max(0, players.length - 1),
      sync_tick: Number(room.sync_tick || 0) + 1,
      last_activity: iso(),
    });
    return { ok: true };
  });

/**
 * الغرفة التي ما زال اللاعب داخلها. تُستخدم لإرجاعه إلى نفس الغرفة
 * لو خرج من التطبيق أو انقطع اتصاله، ما دامت الغرفة شغالة.
 */
export const findActiveRoom = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const database = db(context);
    const seats = asList(await database.entities.RoomPlayer.filter({ user_id: context.user.id }));
    for (const seat of seats) {
      const room = await database.entities.Room.get(seat.room_id).catch(() => null);
      if (!room) {
        await database.entities.RoomPlayer.delete(seat.id).catch(() => null);
        continue;
      }
      if (room.status === "finished") continue;
      // غرفة مهجورة منذ أكثر من ساعة لا تُعيد أحداً؛ تُغلق حتى لا تحبس اللاعب.
      const idle = Date.now() - new Date(room.last_activity || room.created_date).getTime();
      if (idle > 60 * 60 * 1000) {
        await closeRoomRecords(database, room.id);
        continue;
      }
      return { ok: true, roomId: room.id, status: room.status };
    }
    return { ok: true, roomId: "" };
  });

export const movePlayer = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ roomId: z.string(), playerId: z.string(), team: z.enum(["A", "B", "none"]) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const check = await requireHost(database, data.roomId, context.user.id);
    if (check.error) return { ok: false, error: check.error };

    const { room, players } = check;
    const target = players.find((player) => player.id === data.playerId);
    if (!target) return { ok: false, error: "اللاعب غير موجود في هذه الغرفة." };
    if (target.is_referee) {
      return { ok: false, error: "الحكم لا يُوزَّع على الفرق. سلّم التحكيم للاعب آخر أولاً." };
    }

    const teamSize = Number(room.team_size || 2);
    if (data.team !== "none") {
      const inTeam = players.filter((player) => player.team === data.team && player.id !== target.id).length;
      if (inTeam >= teamSize) return { ok: false, error: "هذا الفريق مكتمل. أخرج لاعباً منه أولاً." };
    }

    const next = players.map((player) => {
      if (player.id !== target.id) return player;
      const staysCaptain = !!player.is_captain && player.team === data.team;
      return { ...player, team: data.team, is_captain: staysCaptain };
    });
    await applyRoster(database, data.roomId, next);
    await applySquadNames(database, room, next);
    return { ok: true };
  });

export const setCaptain = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ roomId: z.string(), playerId: z.string() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const check = await requireHost(database, data.roomId, context.user.id);
    if (check.error) return { ok: false, error: check.error };

    const { players } = check;
    const target = players.find((player) => player.id === data.playerId);
    if (!target) return { ok: false, error: "اللاعب غير موجود في هذه الغرفة." };
    if (target.team !== "A" && target.team !== "B") {
      return { ok: false, error: "وزّع اللاعب على فريق أولاً ثم اختره قائداً." };
    }

    const makeCaptain = !target.is_captain;
    const updates = players
      .filter((player) => player.team === target.team)
      .map((player) => ({ id: player.id, is_captain: player.id === target.id ? makeCaptain : false }))
      .filter((entry) => {
        const current = players.find((player) => player.id === entry.id);
        return !!current?.is_captain !== entry.is_captain;
      });

    if (updates.length) await database.entities.RoomPlayer.bulkUpdate(updates);
    await touchRoom(database, data.roomId);
    return { ok: true };
  });

export const randomizeTeams = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ roomId: z.string() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const check = await requireHost(database, data.roomId, context.user.id);
    if (check.error) return { ok: false, error: check.error };

    const { room, players } = check;
    if (!players.length) return { ok: false, error: "لا يوجد لاعبون بعد." };

    const teamSize = Number(room.team_size || 2);
    const referees = players.filter((player) => player.is_referee);
    const shuffled = shuffle(players.filter((player) => !player.is_referee));
    const teamACount = Math.min(teamSize, Math.ceil(shuffled.length / 2));
    const kept = { A: null, B: null };
    const roster = shuffled.map((player, index) => {
      const team = index < teamACount ? "A" : "B";
      const keepCaptain = !!player.is_captain && player.team === team && !kept[team];
      if (keepCaptain) kept[team] = player.id;
      return { ...player, team, is_captain: keepCaptain };
    });
    const next = [...roster, ...referees.map((player) => ({ ...player, team: "none", is_captain: false }))];

    await applyRoster(database, data.roomId, next);
    await applySquadNames(database, room, next);
    return { ok: true };
  });

/**
 * تجهيز أسئلة المباراة: يولّد المحرك ألغازاً جديدة تكفي عدد الجولات
 * كلما نفدت الألغاز غير المستخدمة، فتبقى كل مباراة كاملة ومتنوعة.
 */
export const prepareChallenges = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ roomId: z.string(), generate: z.boolean().optional() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const room = await database.entities.Room.get(data.roomId).catch(() => null);
    if (!room) return { ok: false, error: "الغرفة غير موجودة." };
    if (room.status !== "waiting") return { ok: true, ready: 0, needed: 0, created: 0, pending: 0 };
    const { players, me } = await getMembership(database, room.id, context.user.id);
    if (!me?.is_host) return { ok: false, error: "منشئ الغرفة فقط يجهّز الأسئلة." };
    const rounds = Math.min(9, Math.max(1, Number(room.rounds || DEFAULT_ROUNDS)));
    const audience = [...new Set(players.filter((player) => !player.is_bot).map((player) => player.user_id))];
    const seenRows = audience.length
      ? asList(
          await database.entities.ContentSeen.filter({ mode: "classic", user_id: { $in: audience } }).catch(() => []),
        )
      : [];
    // الفحص السريع لا يولّد شيئاً؛ التوليد يجري في نداءات تالية حتى لا تنتظر الشاشة طويلاً.
    return ensureFreshPool(database, {
      rounds,
      teamSize: Number(room.team_size || 2),
      maxNew: data.generate ? 2 : 0,
      seenIds: new Set(seenRows.map((row) => row.key)),
    });
  });

export const startGame = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ roomId: z.string() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const room = await database.entities.Room.get(data.roomId).catch(() => null);
    if (!room) return { ok: false, error: "الغرفة غير موجودة." };
    if (room.status !== "waiting") return { ok: false, error: "بدأت المباراة بالفعل." };

    const { players, me } = await getMembership(database, room.id, context.user.id);
    if (!me?.is_host) return { ok: false, error: "منشئ الغرفة فقط يمكنه بدء المباراة." };

    const teamSize = Number(room.team_size || 2);
    const readiness = rosterReadiness(teamSize, players);
    if (!readiness.ready) return { ok: false, error: readiness.error };

    const refereePlayer = players.find((player) => player.is_referee) || null;
    if (room.referee_enabled && !refereePlayer) {
      return { ok: false, error: "اختر حكماً للمباراة أو أوقف وضع الحكم قبل البدء." };
    }

    const slots = slotMap(players);
    await database.entities.RoomPlayer.bulkUpdate(
      players.map((player) => ({ id: player.id, slot: slots.get(player.id) })),
    );
    // اسم الفريق يُؤخذ من التيم المرتبط إن وُجد، وإلا يبقى ما كتبه أول لاعب في الفريق.
    await applySquadNames(database, room, players);

    // المخرب السري: لاعب بشري واحد يُختار عشوائياً، ويحتاج ٣ لاعبين بشريين ليكون التصويت ذا معنى.
    // الحكم خارج الفريقين فلا يكون مخرباً ولا يدخل في التصويت.
    const humans = players.filter((player) => !player.is_bot && !player.is_referee);
    const saboteurActive = !!room.saboteur_enabled && humans.length >= 3;
    const saboteur = saboteurActive ? humans[Math.floor(Math.random() * humans.length)] : null;
    if (saboteur) await database.entities.RoomPlayer.update(saboteur.id, { is_saboteur: true });

    const challenges = asList(await database.entities.Challenge.filter({ is_active: true }));
    const roundsWanted = Math.min(9, Math.max(1, Number(room.rounds || DEFAULT_ROUNDS)));
    // الألغاز اللي الناس اللي في الغرفة شافوها قبل كده، حتى ما تتكررش لهم.
    const audience = [...new Set(players.filter((player) => !player.is_bot).map((player) => player.user_id))];
    const seenRows = audience.length
      ? asList(
          await database.entities.ContentSeen.filter({ mode: "classic", user_id: { $in: audience } }).catch(() => []),
        )
      : [];
    const seenIds = new Set(seenRows.map((row) => row.key));
    const picked = pickChallenges(challenges, teamSize, roundsWanted, seenIds);
    if (!picked.length) {
      return { ok: false, error: "لا توجد تحديات مناسبة لهذا العدد من اللاعبين. أضف تحديات من لوحة التحكم." };
    }
    if (picked.length < roundsWanted) {
      return { ok: false, error: "جارٍ تجهيز أسئلة المباراة. انتظر لحظة ثم اضغط بدء المباراة مرة أخرى." };
    }

    // نحفظ الاستخدام حتى يفضّل المحرك ألغازاً أخرى في المباريات القادمة.
    await database.entities.Challenge.bulkUpdate(
      picked.map((challenge) => ({
        id: challenge.id,
        times_used: Number(challenge.times_used || 0) + 1,
        last_used_at: iso(),
      })),
    ).catch(() => null);

    // ونسجّل إن اللاعبين دول شافوا الألغاز دي، فمش هترجع لهم في مباراة تانية.
    if (audience.length) {
      await database.entities.ContentSeen.bulkCreate(
        audience.flatMap((userId) =>
          picked.map((challenge) => ({
            user_id: userId,
            mode: "classic",
            variant: "",
            key: challenge.id,
            seen_at: iso(),
          })),
        ),
      ).catch(() => null);
    }

    const startedAt = iso();
    await database.entities.Room.update(room.id, {
      status: "playing",
      saboteur_enabled: saboteurActive,
      saboteur_user_id: saboteur ? saboteur.user_id : "",
      saboteur_revealed: false,
      saboteur_caught: false,
      saboteur_rewarded: false,
      referee_enabled: !!refereePlayer,
      referee_player_id: refereePlayer?.id || "",
      referee_user_id: refereePlayer?.user_id || "",
      current_round: 0,
      total_rounds: picked.length,
      challenge_ids: picked.map((c) => c.id),
      round_started_at: startedAt,
      round_duration_sec: Number(picked[0].duration_sec || ROUND_SECONDS),
      sync_tick: Number(room.sync_tick || 0) + 1,
      last_activity: startedAt,
    });

    await logEvent(database, {
      roomId: room.id,
      kind: "match_start",
      message: `بدأت المباراة: ${picked.length} جولات${refereePlayer ? ` بحكم ${refereePlayer.name}` : ""}`,
      actorUserId: context.user.id,
      actorName: me.name,
    });
    await logEvent(database, {
      roomId: room.id,
      kind: "round_start",
      message: `بداية الجولة ١: ${picked[0].title}`,
    });
    return { ok: true };
  });

export const getRoomState = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ roomId: z.string() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    let room = await database.entities.Room.get(data.roomId).catch(() => null);
    if (!room) return { ok: false, error: "الغرفة غير موجودة أو تم إغلاقها." };

    const { players, me } = await getMembership(database, room.id, context.user.id);
    if (!me) return { ok: false, error: "لست لاعباً في هذه الغرفة." };

    const now = Date.now();
    // نبضة الحضور تُكتب كل عشر ثوانٍ فقط بدل كل قراءة، فتبقى الغرفة محدثة بلا استهلاك حد الكتابة.
    const lastSeen = me.last_seen ? new Date(me.last_seen).getTime() : 0;
    if (now - lastSeen > 10000) {
      await database.entities.RoomPlayer.update(me.id, { last_seen: iso() }).catch(() => null);
    }

    // التحدي وحلّه للجولة الحالية يُقرآن مرة واحدة ويُستخدمان في كل ما يلي.
    let roundChallenge = null;
    let roundSolution = null;
    if (room.status === "playing") {
      const challengeId = room.challenge_ids?.[room.current_round];
      roundChallenge = challengeId
        ? await database.entities.Challenge.get(challengeId).catch(() => null)
        : null;
      const solutions = roundChallenge
        ? await database.entities.ChallengeSolution.filter({ challenge_id: roundChallenge.id })
        : [];
      roundSolution = solutions[0] ?? null;
    }

    // المنافسون الافتراضيون يلعبون بنفس القواعد: إجابتهم تُسجَّل هنا في وقتها المحدد.
    if (room.status === "playing") {
      const changed = await materializeBots(database, room, players, {
        challenge: roundChallenge,
        solution: roundSolution,
      });
      if (changed) room = (await database.entities.Room.get(room.id).catch(() => null)) ?? room;
    }

    const publicPlayers = rosterOrder(players).map((p) => ({
      id: p.id,
      name: p.name,
      team: p.team,
      slot: Number(p.slot || 0),
      isHost: !!p.is_host,
      isCaptain: !!p.is_captain,
      isMe: p.user_id === context.user.id,
      isReferee: !!p.is_referee,
      isBot: !!p.is_bot,
      avatarUrl: p.avatar_url || "",
      botLevel: p.bot_level || "",
      botAvatar: p.bot_avatar || "",
      botStyle: p.bot_style || "",
      online:
        !!p.is_bot ||
        p.user_id === context.user.id ||
        (!!p.last_seen && now - new Date(p.last_seen).getTime() < 15000),
    }));

    const state = {
      room: {
        id: room.id,
        code: room.code,
        status: room.status,
        teamSize: Number(room.team_size || 2),
        rounds: Number(room.rounds || DEFAULT_ROUNDS),
        currentRound: Number(room.current_round || 0),
        totalRounds: Number(room.total_rounds || 0),
        roundStartedAt: room.round_started_at || "",
        roundDurationSec: Number(room.round_duration_sec || 0),
        timerMode: room.timer_mode === "open" ? "open" : "timed",
        powersEnabled: !!room.powers_enabled,
        saboteurEnabled: !!room.saboteur_enabled,
        refereeEnabled: !!room.referee_enabled,
        refereeName: players.find((player) => player.is_referee)?.name || "",
        teamNames: { A: teamLabel(room, "A"), B: teamLabel(room, "B") },
        teamSquads: { A: room.team_a_squad_id || "", B: room.team_b_squad_id || "" },
        namingTeam: namingTeam(room, me, players),
        syncTick: Number(room.sync_tick || 0),
      },
      me: {
        playerId: me.id,
        userId: context.user.id,
        name: me.name,
        team: me.team,
        slot: Number(me.slot || 0),
        isHost: !!me.is_host,
        isCaptain: !!me.is_captain,
        isReferee: !!me.is_referee,
      },
      players: publicPlayers,
      round: null,
      team: null,
      opponent: null,
      results: null,
      bots: [],
      powers: { enabled: !!room.powers_enabled, allowed: [], used: [], roundUsed: "" },
      saboteur: { enabled: false, isMe: false, used: 0, canSabotage: false, teammates: [] },
      serverNow: iso(),
    };

    if (room.status === "waiting") return { ok: true, state };

    // شاشة الحكم: التحدي كاملاً والإجابة الصحيحة وحالة الفريقين وسجل الأحداث، للحكم وحده.
    if (room.status === "playing" && me.is_referee) {
      state.referee = await buildRefereeState(database, room, players);
      return { ok: true, state };
    }

    const submissions = await database.entities.Submission.filter({ room_id: room.id });
    const teamSubs = submissions.filter((s) => s.team === me.team);
    const opponentTeam = me.team === "A" ? "B" : "A";

    if (room.status === "playing") {
      const challenge = roundChallenge;
      const solution = roundSolution;
      const duration = Number(room.round_duration_sec || challenge?.duration_sec || ROUND_SECONDS);
      const openMode = room.timer_mode === "open";
      const roundSubs = teamSubs.filter((s) => s.round_index === Number(room.current_round));
      const opponentSubs = submissions.filter(
        (s) => s.team === opponentTeam && s.round_index === Number(room.current_round),
      );

      // أي لاعب في الفريق يرسل الإجابة؛ لا ننتظر لاعباً بعينه حتى لا تتوقف الجولة.
      const teammates = players.filter((player) => player.team === me.team);
      const powerRows = room.powers_enabled
        ? await database.entities.PowerUse.filter({ room_id: room.id })
        : [];
      const myPowerRows = powerRows.filter((entry) => entry.team === me.team);
      const roundPowerRows = myPowerRows.filter(
        (entry) => Number(entry.round_index) === Number(room.current_round),
      );
      const attemptBonus = roundPowerRows.some((entry) => entry.power === "attempt") ? 1 : 0;
      const hintRow = roundPowerRows.find((entry) => entry.power === "hint");
      const revealRow = roundPowerRows.find((entry) => entry.power === "reveal");
      const baseAttempts = Math.max(1, Number(challenge?.max_attempts || 2));
      const maxAttempts = baseAttempts + attemptBonus;
      const attemptsLeft = Math.max(0, maxAttempts - roundSubs.filter((s) => !s.is_correct).length);

      // لاعب وحدَه في فريقه (ضد فريق آلي) يرى كل معلومات فريقه، لأنه لا زميل يشاركه إياها.
      const soloTeam = teammates.length < Number(room.team_size || 2);
      const pieceSlots = soloTeam
        ? Array.from(
            { length: Math.max(1, Number(challenge?.players_max || room.team_size || 2)) },
            (_, index) => index + 1,
          )
        : [Number(me.slot || 1)];
      const myPieces = pieceSlots.map((slot) => solution?.pieces?.[slot - 1] ?? "").filter(Boolean);

      state.round = challenge
        ? {
            index: Number(room.current_round),
            total: Number(room.total_rounds),
            title: challenge.title,
            type: challenge.type,
            prompt: challenge.prompt,
            pieceType: challenge.piece_type || "text",
            piece: myPieces[0] ?? "",
            pieces: myPieces,
            soloTeam,
            revealSeconds: Number(challenge.reveal_seconds || 0),
            durationSec: duration,
            penaltySec: Number(challenge.penalty_sec ?? 15),
            answerType: challenge.answer_type || "text",
            endsAt: new Date(new Date(room.round_started_at).getTime() + duration * 1000).toISOString(),
            timerMode: openMode ? "open" : "timed",
            canEndRound: !!me.is_host,
            responderName: "",
            canAnswer: true,
            maxAttempts,
            baseAttempts,
            attemptsLeft,
            hint: hintRow?.effect || "",
            hiddenInfo: revealRow?.effect || "",
            pieceHiddenUntil: me.piece_hidden_until || "",
          }
        : null;

      state.powers = {
        enabled: !!room.powers_enabled,
        allowed: Array.isArray(room.allowed_powers) ? room.allowed_powers : [],
        used: myPowerRows.map((entry) => entry.power),
        roundUsed: roundPowerRows[0]?.power || "",
      };

      const sabotageRows = room.saboteur_enabled
        ? asList(await database.entities.Sabotage.filter({ room_id: room.id }))
        : [];
      const mySabotages = sabotageRows.filter((row) => row.actor_user_id === context.user.id);
      const sabotagedThisRound = mySabotages.some(
        (row) => Number(row.round_index) === Number(room.current_round),
      );
      state.saboteur = {
        enabled: !!room.saboteur_enabled && !!room.saboteur_user_id,
        isMe: me.is_saboteur === true,
        used: mySabotages.length,
        canSabotage: me.is_saboteur === true && !sabotagedThisRound && mySabotages.length < 3,
        teammates: players
          .filter((player) => player.team === me.team && player.user_id !== me.user_id && !player.is_bot)
          .map((player) => ({ id: player.id, name: player.name })),
      };

      state.team = {
        team: me.team,
        label: teamLabel(room, me.team),
        solved: roundSubs.some((s) => s.is_correct),
        attempts: roundSubs.length,
        roundPenalty: roundSubs.reduce((total, s) => total + Number(s.penalty_sec || 0), 0),
        correctCount: new Set(teamSubs.filter((s) => s.is_correct).map((s) => s.round_index)).size,
        wrongCount: teamSubs.filter((s) => !s.is_correct).length,
      };
      state.opponent = {
        team: opponentTeam,
        label: teamLabel(room, opponentTeam),
        solved: opponentSubs.some((s) => s.is_correct),
        correctCount: new Set(submissions.filter((s) => s.team === opponentTeam && s.is_correct).map((s) => s.round_index))
          .size,
      };

      const roundAll = submissions.filter((s) => s.round_index === Number(room.current_round));
      const botPlayers = players.filter((player) => player.is_bot);
      // إجابة الفريق المنافس لا تُكشف قبل نهاية الجولة: تُعرض إجابة زملائك فقط.
      state.bots = botPlayers.map((bot) => {
        const mine = roundAll.find((submission) => submission.user_id === bot.user_id);
        return {
          id: bot.id,
          name: bot.name,
          team: bot.team,
          level: bot.bot_level || "medium",
          avatar: bot.bot_avatar || "",
          style: bot.bot_style || "",
          status: mine ? "answered" : "thinking",
          correct: mine ? !!mine.is_correct : null,
          answer: mine && mine.team === me.team ? mine.answer : "",
        };
      });
    }

    if (room.status === "finished") {
      const stored = await database.entities.MatchResult.filter({ room_id: room.id });
      const playerStats = players
        .filter((player) => !player.is_referee)
        .map((player) => {
          const mine = submissions.filter((s) => s.user_id === player.user_id);
          const correct = mine.filter((s) => s.is_correct);
          return {
            name: player.name,
            team: player.team,
            teamLabel: teamLabel(room, player.team),
            correct: correct.length,
            wrong: mine.filter((s) => !s.is_correct).length,
            time: Math.round(correct.reduce((total, s) => total + Number(s.elapsed_sec || 0), 0)),
            isBot: !!player.is_bot,
            level: player.bot_level || "",
            avatar: player.bot_avatar || "",
            style: player.bot_style || "",
            win: stored.find((record) => record.team === player.team)?.is_winner === true,
          };
        })
        .sort((a, b) => b.correct - a.correct || a.time - b.time);

      const roundPlan = await loadRoundPlan(database, room);
      const roundsDetail = roundPlan.map((entry, index) => ({
        index,
        title: entry.title,
        teams: ["A", "B"].map((team) => {
          const subs = submissions.filter((s) => s.round_index === index && s.team === team);
          const solved = subs.find((s) => s.is_correct) ?? null;
          return {
            team,
            solved: !!solved,
            time: solved ? Number(solved.elapsed_sec || 0) : null,
            wrong: subs.filter((s) => !s.is_correct).length,
            penalty: subs.reduce((total, s) => total + Number(s.penalty_sec || 0), 0),
          };
        }),
      }));

      state.results = {
        teams: ["A", "B"].map((team) => {
          const record = stored.find((r) => r.team === team);
          return {
            team,
            label: teamLabel(room, team),
            totalTime: Number(record?.total_time_sec ?? 0),
            correct: Number(record?.correct_count ?? 0),
            wrong: Number(record?.wrong_count ?? 0),
            penalty: Number(record?.penalty_sec ?? 0),
            isWinner: !!record?.is_winner,
            playerNames: record?.player_names || "",
          };
        }),
        players: playerStats,
        bots: playerStats.filter((player) => player.isBot),
        winner: stored.find((r) => r.is_winner)?.team ?? null,
        rounds: Number(room.total_rounds || 0),
        roundsDetail,
        refereeName: players.find((player) => player.is_referee)?.name || "",
      };

      const voteRows = asList(await database.entities.SaboteurVote.filter({ room_id: room.id }));
      const humanPlayers = players.filter((player) => !player.is_bot && !player.is_referee);
      const saboteurPlayer = players.find((player) => player.user_id === room.saboteur_user_id) || null;
      const voteCounts = new Map();
      for (const vote of voteRows) {
        voteCounts.set(vote.target_user_id, (voteCounts.get(vote.target_user_id) || 0) + 1);
      }
      state.saboteur = {
        enabled: !!room.saboteur_enabled && !!room.saboteur_user_id,
        isMe: context.user.id === room.saboteur_user_id,
        revealed: !!room.saboteur_revealed,
        caught: !!room.saboteur_caught,
        myVote: voteRows.find((vote) => vote.voter_user_id === context.user.id)?.target_user_id || "",
        votesCount: voteRows.length,
        votersTotal: humanPlayers.length,
        saboteurName: room.saboteur_revealed ? saboteurPlayer?.name || "" : "",
        candidates: humanPlayers.map((player) => ({
          userId: player.user_id,
          name: player.name,
          team: player.team,
          votes: voteCounts.get(player.user_id) || 0,
          isSaboteur: !!room.saboteur_revealed && player.user_id === room.saboteur_user_id,
        })),
      };
    }

    return { ok: true, state };
  });

export const submitAnswer = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ roomId: z.string(), roundIndex: z.number().int(), answer: z.string().max(160) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const room = await database.entities.Room.get(data.roomId).catch(() => null);
    if (!room) return { ok: false, error: "الغرفة غير موجودة." };
    if (room.status !== "playing") return { ok: false, error: "المباراة غير جارية." };
    if (Number(room.current_round) !== data.roundIndex) return { ok: false, error: "انتهت هذه الجولة." };

    const { me } = await getMembership(database, room.id, context.user.id);
    if (!me) return { ok: false, error: "لست لاعباً في هذه الغرفة." };
    if (me.is_referee) return { ok: false, error: "الحكم لا يرسل إجابات ولا يحصل على نقاط." };

    const openMode = room.timer_mode === "open";
    const challengeId = room.challenge_ids?.[data.roundIndex];
    const challenge = challengeId ? await database.entities.Challenge.get(challengeId).catch(() => null) : null;
    if (!challenge) return { ok: false, error: "التحدي غير متاح." };

    const existing = await database.entities.Submission.filter({
      room_id: room.id,
      round_index: data.roundIndex,
      team: me.team,
      is_correct: true,
    });
    if (existing.length) return { ok: false, error: "فريقك حلّ هذه الجولة بالفعل." };

    // الوضع المفتوح: الفريق الأسرع فقط يفوز بالجولة، فلا تُقبل إجابة بعد اعتماد إجابة صحيحة.
    if (openMode) {
      const roundSolved = await database.entities.Submission.filter({
        room_id: room.id,
        round_index: data.roundIndex,
        is_correct: true,
      });
      if (roundSolved.length) return { ok: false, error: "انتهت هذه الجولة بإجابة صحيحة." };
    }

    const roundPowers = await database.entities.PowerUse.filter({
      room_id: room.id,
      round_index: data.roundIndex,
      team: me.team,
    });
    const attemptBonus = roundPowers.some((entry) => entry.power === "attempt") ? 1 : 0;
    const doublesValue = roundPowers.some((entry) => entry.power === "double");
    const maxAttempts = Math.max(1, Number(challenge.max_attempts || 2)) + attemptBonus;
    const wrongSoFar = await database.entities.Submission.filter({
      room_id: room.id,
      round_index: data.roundIndex,
      team: me.team,
      is_correct: false,
    });
    if (wrongSoFar.length >= maxAttempts) {
      return { ok: false, error: "استنفد فريقكم محاولات هذه الجولة." };
    }

    const duration = Number(room.round_duration_sec || challenge.duration_sec || ROUND_SECONDS);
    const endsAt = new Date(room.round_started_at).getTime() + duration * 1000;
    // في الوضع المفتوح لا حدّ زمني للجولة؛ وفي الوضع المحدد بوقت لا تُقبل إجابة بعد انتهائه.
    if (!openMode && Date.now() > endsAt + 1000) return { ok: false, error: "انتهى وقت هذه الجولة." };

    const solutions = await database.entities.ChallengeSolution.filter({ challenge_id: challenge.id });
    const correct = isAnswerCorrect(solutions[0], data.answer, challenge.answer_type || "text");

    const elapsed = Math.min(
      duration,
      Math.max(0, (Date.now() - new Date(room.round_started_at).getTime()) / 1000),
    );
    // «مضاعفة قيمة الجولة»: يُحتسب نصف الزمن الفعلي لفريق استخدمها في هذه الجولة.
    const credited = doublesValue ? elapsed / 2 : elapsed;
    const penalty = correct ? 0 : Number(challenge.penalty_sec ?? 15);

    await database.entities.Submission.create({
      room_id: room.id,
      round_index: data.roundIndex,
      team: me.team,
      user_id: context.user.id,
      player_name: me.name,
      challenge_id: challenge.id,
      answer: data.answer.slice(0, 160),
      is_correct: correct,
      elapsed_sec: Math.round(credited),
      penalty_sec: penalty,
    });

    await logEvent(database, {
      roomId: room.id,
      roundIndex: data.roundIndex,
      kind: "answer",
      message: `${me.name}: ${correct ? "إجابة صحيحة" : "إجابة خاطئة"} في الجولة ${data.roundIndex + 1}`,
      actorUserId: context.user.id,
      actorName: me.name,
      team: me.team,
    });

    await database.entities.Room.update(room.id, {
      sync_tick: Number(room.sync_tick || 0) + 1,
      last_activity: iso(),
    });

    if (correct) {
      await advanceIfReady(database, room.id, data.roundIndex).catch(() => null);
    }

    const attemptsLeft = Math.max(0, maxAttempts - wrongSoFar.length - (correct ? 0 : 1));
    return { ok: true, correct, penalty, elapsed: Math.round(credited), attemptsLeft };
  });

/**
 * استخدام قدرة خاصة: كل قدرة مرة واحدة لكل فريق في المباراة، وقدرة واحدة لكل فريق في الجولة.
 * الأثر يُحسب في الخادم فقط ويُسجَّل في PowerUse، فلا يمكن تعديله من المتصفح.
 */
export async function applyPower(database, { roomId, userId, power }) {
  const room = await database.entities.Room.get(roomId).catch(() => null);
  if (!room) return { ok: false, error: "الغرفة غير موجودة." };
  if (room.status !== "playing") return { ok: false, error: "القدرات تُستخدم داخل المباراة فقط." };
  if (!room.powers_enabled) return { ok: false, error: "القدرات الخاصة متوقفة في هذه الغرفة." };
  const allowed = Array.isArray(room.allowed_powers) ? room.allowed_powers : [];
  if (!allowed.includes(power)) return { ok: false, error: "هذه القدرة غير مسموحة في الغرفة." };

  const { me } = await getMembership(database, room.id, userId);
  if (!me || (me.team !== "A" && me.team !== "B")) return { ok: false, error: "لست لاعباً في فريق بعد." };

  const round = Number(room.current_round || 0);
  const duration = Number(room.round_duration_sec || ROUND_SECONDS);
  const endsAt = new Date(room.round_started_at).getTime() + duration * 1000;
  if (room.timer_mode !== "open" && Date.now() > endsAt) {
    return { ok: false, error: "انتهى وقت هذه الجولة." };
  }

  const solved = await database.entities.Submission.filter({
    room_id: room.id,
    round_index: round,
    team: me.team,
    is_correct: true,
  });
  if (solved.length) return { ok: false, error: "فريقكم حلّ هذه الجولة بالفعل." };

  const used = await database.entities.PowerUse.filter({ room_id: room.id });
  const mine = used.filter((entry) => entry.team === me.team);
  if (mine.some((entry) => entry.power === power)) {
    return { ok: false, error: "استخدم فريقكم هذه القدرة من قبل في هذه المباراة." };
  }
  if (mine.some((entry) => Number(entry.round_index) === round)) {
    return { ok: false, error: "لكل فريق قدرة واحدة فقط في الجولة الواحدة." };
  }

  const challengeId = room.challenge_ids?.[round];
  const challenge = challengeId ? await database.entities.Challenge.get(challengeId).catch(() => null) : null;
  if (!challenge) return { ok: false, error: "التحدي غير متاح." };

  const solutions = await database.entities.ChallengeSolution.filter({ challenge_id: challenge.id });
  const solution = solutions[0] ?? null;
  if (!solution && (power === "hint" || power === "reveal")) {
    return { ok: false, error: "لا توجد معلومات إضافية عن هذا التحدي." };
  }

  let effect = "";
  if (power === "freeze") {
    await database.entities.Room.update(room.id, {
      round_duration_sec: duration + FREEZE_SECONDS,
      sync_tick: Number(room.sync_tick || 0) + 1,
      last_activity: iso(),
    });
    effect = `أُضيفت ${FREEZE_SECONDS} ثوانٍ إلى وقت الجولة.`;
  } else if (power === "hint") {
    effect = buildInsight(solution, challenge, "hint");
  } else if (power === "reveal") {
    effect = buildInsight(solution, challenge, "reveal");
  } else if (power === "attempt") {
    effect = "محاولة إضافية واحدة لفريقكم في هذه الجولة.";
  } else {
    effect = "يُحسب زمن هذه الجولة بنصف قيمته عند حلها.";
  }

  await database.entities.PowerUse.create({
    room_id: room.id,
    round_index: round,
    team: me.team,
    power,
    user_id: userId,
    player_name: me.name,
    effect: String(effect).slice(0, 300),
  });

  await touchRoom(database, room.id);
  return { ok: true, power, effect };
}

export const usePower = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ roomId: z.string(), power: z.enum(POWER_KEYS) }))
  .handler(({ data, context }) =>
    applyPower(db(context), { roomId: data.roomId, userId: context.user.id, power: data.power }),
  );

export const advanceRound = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ roomId: z.string(), expectedRound: z.number().int() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    return advanceIfReady(database, data.roomId, data.expectedRound);
  });

// إنهاء الجولة يدوياً في الوضع المفتوح: منشئ الغرفة فقط، ولا يُغلق إلا الجولة التي يراها.
export const endRoundByHost = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ roomId: z.string(), expectedRound: z.number().int() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const room = await database.entities.Room.get(data.roomId).catch(() => null);
    if (!room) return { ok: false, error: "الغرفة غير موجودة." };
    if (room.status !== "playing") return { ok: false, error: "لا توجد جولة جارية." };
    if (Number(room.current_round) !== data.expectedRound) return { ok: true, already: true };

    const { me } = await getMembership(database, room.id, context.user.id);
    if (!me?.is_host) return { ok: false, error: "منشئ الغرفة فقط يمكنه إنهاء الجولة." };

    return stepRound(database, room);
  });

/**
 * اسم الفريق في الغرفة: يكتبه أول لاعب يدخل الفريق، ما دام الفريق غير مرتبط بتيم مسجّل.
 * اسم التيم المرتبط لا يتغيّر أبداً.
 */
export const setTeamName = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ roomId: z.string(), team: z.enum(["A", "B"]), name: z.string().max(20) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const room = await database.entities.Room.get(data.roomId).catch(() => null);
    if (!room) return { ok: false, error: "الغرفة غير موجودة." };
    if (room.status !== "waiting") return { ok: false, error: "لا يمكن تغيير اسم الفريق بعد بدء المباراة." };

    const { players, me } = await getMembership(database, room.id, context.user.id);
    if (!me) return { ok: false, error: "لست لاعباً في هذه الغرفة." };
    if (me.team !== data.team) return { ok: false, error: "لست في هذا الفريق." };
    if (data.team === "A" ? room.team_a_squad_id : room.team_b_squad_id) {
      return { ok: false, error: "اسم هذا الفريق مرتبط بتيم مسجّل ولا يمكن تغييره." };
    }

    const first = players
      .filter((player) => player.team === data.team && !player.is_bot && !player.is_referee)
      .sort((a, b) => new Date(a.joined_at || 0).getTime() - new Date(b.joined_at || 0).getTime())[0];
    if (!first || first.id !== me.id) {
      return { ok: false, error: "أول لاعب يدخل الفريق هو من يكتب اسمه." };
    }

    const name = String(data.name || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 20);
    await database.entities.Room.update(
      room.id,
      data.team === "A" ? { team_a_name: name } : { team_b_name: name },
    );
    await touchRoom(database, room.id);
    return { ok: true, name };
  });

export const getLeaderboard = createServerFn({ method: "POST" })
  .validator(z.object({ limit: z.number().int().min(1).max(20).optional() }))
  .handler(async ({ data, context }) => {
    const database = context.getBase44().asServiceRole;
    const rows = asList(await database.entities.MatchResult.filter({ is_winner: true }, { sort: "-finished_at", limit: 60 }));
    return rows
      .sort((a, b) => b.correct_count - a.correct_count || a.total_time_sec - b.total_time_sec)
      .slice(0, data.limit ?? 8)
      .map((row) => ({
        id: row.id,
        team: row.team_label || TEAM_LABELS[row.team] || "فريق",
        players: row.room_code ? `غرفة ${row.room_code}` : `${row.players_count || 0} لاعبين`,
        time: formatClock(Number(row.total_time_sec || 0)),
        correct: Number(row.correct_count || 0),
      }));
  });