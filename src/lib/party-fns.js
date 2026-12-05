import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { displayName } from "@/lib/user-name";
import { DRAW_WORDS, pickDrawWords, pickWaveQuestion, pickSilentOptions, silentCategory, tabooBanned } from "@/lib/party-content";
import { loadContentPack } from "@/lib/party-content-pool.server";
import {
  SILENT_ACT_SECONDS,
  TABOO_POINTS,
  advanceExtraPhase,
  buildExtraTurns,
  isExtraMode,
  maybeResolveExtra,
  runExtraBots,
  startExtraTurn,
} from "@/lib/party-extra.server";

const db = (context) => context.getBase44().asServiceRole;
const asList = (value) => (Array.isArray(value) ? value : value?.items ?? []);
/** بيانات كل خيار في أنماط الكلمات (كلمات ممنوعة / تصنيف) كما خزّنها المحرك. */
function parseOptionMeta(raw) {
  if (!raw) return {};
  try {
    const value = JSON.parse(raw);
    return value && typeof value === "object" ? value : {};
  } catch {
    return {};
  }
}
const iso = () => new Date().toISOString();
const nowMs = () => Date.now();

const PICK_SECONDS = 20;
const DRAW_SECONDS = 30;
const STEAL_SECONDS = 10;
const REVEAL_SECONDS = 9;
const ANSWER_SECONDS = 30;
const TABOO_SECONDS = 45;
const MAX_PLAYERS = 10;
const DRAW_POINTS = 10;
const STEAL_POINTS = 6;
const WAVE_POINT = 5;
const BOT_NAMES = ["نور", "سيف", "لولي", "زيزو", "فارس", "ميمي", "جوجو", "توتو", "كوكي"];

/* ------------------------------ أدوات مساعدة ------------------------------ */

const digits = (value) =>
  String(value ?? "")
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[^0-9]/g, "");

const cleanName = (value, fallback) => {
  const text = String(value ?? "").replace(/\s+/g, " ").trim().slice(0, 20);
  return text.length >= 2 ? text : String(fallback || "لاعب").slice(0, 20);
};

/** تطبيع الإجابة العربية: تشكيل وألف وهمزات وتاء مربوطة وأداة تعريف. */
function normalize(value) {
  return String(value ?? "")
    .replace(/[\u064B-\u0652\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\u0621-\u064A0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^ال/, "");
}

async function freeCode(database) {
  for (let attempt = 0; attempt < 14; attempt += 1) {
    const candidate = String(Math.floor(100000 + Math.random() * 900000));
    const taken = asList(await database.entities.PartyRoom.filter({ code: candidate, status: { $in: ["waiting", "playing"] } }));
    if (!taken.length) return candidate;
  }
  return "";
}

async function loadPlayers(database, partyId) {
  const rows = asList(await database.entities.PartyPlayer.filter({ party_id: partyId }));
  return rows.sort((a, b) => new Date(a.joined_at || 0).getTime() - new Date(b.joined_at || 0).getTime());
}

function teamOf(players, team) {
  return players.filter((player) => player.team === team);
}

function pickDrawer(players, team) {
  const members = teamOf(players, team);
  const humans = members.filter((player) => !player.is_bot);
  const pool = humans.length ? humans : members;
  if (!pool.length) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

function difficultyForRound(round) {
  if (round <= 1) return "easy";
  if (round <= 3) return "medium";
  return "hard";
}

async function bumpRoom(database, party, patch) {
  const next = {
    ...patch,
    sync_tick: Number(party.sync_tick || 0) + 1,
    last_activity: iso(),
  };
  return database.entities.PartyRoom.update(party.id, next);
}

async function setTurnPhase(database, party, turn, patch) {
  const updated = await database.entities.PartyTurn.update(turn.id, patch);
  await bumpRoom(database, party, { phase: patch.phase, phase_ends_at: patch.ends_at || "" });
  return updated;
}

async function finishParty(database, party) {
  await database.entities.PartyRoom.update(party.id, {
    status: "finished",
    phase: "finished",
    phase_ends_at: "",
    current_turn_id: "",
    finished_at: iso(),
    sync_tick: Number(party.sync_tick || 0) + 1,
    last_activity: iso(),
  });
  return { party: { ...party, status: "finished", phase: "finished" }, turn: null };
}

/** ما تحتاجه أنماط اللعب الإضافية من المحرك الأساسي. */
const extraApi = {
  bumpRoom,
  setTurnPhase,
  pickDrawer,
  resolveWordTurn: resolveDraw,
  iso,
  nowMs,
};

async function activateTurn(database, party, turn, players) {
  const now = nowMs();
  if (isExtraMode(turn.mode)) {
    return startExtraTurn(database, party, turn, players, extraApi);
  }
  if (party.mode === "draw") {
    const drawer = pickDrawer(players, turn.team);
    const endsAt = new Date(now + PICK_SECONDS * 1000).toISOString();
    const updated = await database.entities.PartyTurn.update(turn.id, {
      phase: "pick",
      started_at: iso(),
      ends_at: endsAt,
      resolved: false,
      winner_team: "",
      answered_by_user_id: "",
      answered_by_name: "",
      points: 0,
      steal_team: "",
      word: "",
      drawing: "",
      drawer_user_id: drawer?.user_id || "",
      drawer_name: drawer?.name || "",
    });
    await bumpRoom(database, party, {
      status: "playing",
      current_turn_id: turn.id,
      round_index: turn.round_index,
      phase: "pick",
      phase_ends_at: endsAt,
      total_turns: Number(party.total_turns || 0),
    });
    return updated;
  }

  const endsAt = new Date(now + ANSWER_SECONDS * 1000).toISOString();
  const updated = await database.entities.PartyTurn.update(turn.id, {
    phase: "answering",
    started_at: iso(),
    ends_at: endsAt,
    resolved: false,
    winner_team: "",
    points: 0,
  });
  await bumpRoom(database, party, {
    status: "playing",
    current_turn_id: turn.id,
    round_index: turn.round_index,
    phase: "answering",
    phase_ends_at: endsAt,
  });
  return updated;
}

async function nextTurn(database, party, players) {
  const turns = asList(await database.entities.PartyTurn.filter({ party_id: party.id })).sort((a, b) => a.seq - b.seq);
  const index = turns.findIndex((turn) => turn.id === party.current_turn_id);
  const upcoming = turns[index + 1];
  if (!upcoming) return finishParty(database, party);
  const fresh = await database.entities.PartyRoom.get(party.id).catch(() => party);
  const activated = await activateTurn(database, fresh, upcoming, players);
  return { party: { ...fresh, status: "playing", current_turn_id: upcoming.id, phase: activated.phase }, turn: activated };
}

/** نتيجة الخربشة: الفريق الذي خمّن يأخذ النقاط وينتهي الدور. */
async function resolveDraw(database, party, turn, guesser, team) {
  const steal = turn.phase === "steal";
  const points = steal ? STEAL_POINTS : turn.mode === "taboo" ? TABOO_POINTS : DRAW_POINTS;
  const endsAt = new Date(nowMs() + REVEAL_SECONDS * 1000).toISOString();
  const updatedTurn = await database.entities.PartyTurn.update(turn.id, {
    phase: "reveal",
    resolved: true,
    winner_team: team,
    answered_by_user_id: guesser.user_id || "",
    answered_by_name: guesser.name || "",
    points,
    ends_at: endsAt,
  });
  const scoreA = Number(party.score_a || 0) + (team === "A" ? points : 0);
  const scoreB = Number(party.score_b || 0) + (team === "B" ? points : 0);
  await bumpRoom(database, party, { score_a: scoreA, score_b: scoreB, phase: "reveal", phase_ends_at: endsAt });
  return { turn: updatedTurn, points, team, scoreA, scoreB };
}

/** تُغلق سؤال «على نفس الموجة» لما كل اللاعبين (بما فيهم المنافسين) يختاروا. */
async function maybeResolveWave(database, party, turn, players) {
  const guesses = asList(await database.entities.PartyGuess.filter({ turn_id: turn.id }));
  if (guesses.length < players.length) return false;
  await resolveWave(database, party, turn);
  return true;
}

/** نتيجة «على نفس الموجة»: النقاط لعدد اللاعبين اللي اختاروا نفس إجابة فريقهم. */
async function resolveWave(database, party, turn) {
  const guesses = asList(await database.entities.PartyGuess.filter({ turn_id: turn.id }));
  const points = { A: 0, B: 0 };
  const counts = { A: 0, B: 0 };
  const majority = { A: "", B: "" };

  for (const team of ["A", "B"]) {
    const picks = guesses.filter((guess) => guess.team === team).map((guess) => guess.value);
    if (!picks.length) continue;
    const tally = new Map();
    picks.forEach((value) => tally.set(value, (tally.get(value) || 0) + 1));
    let top = 0;
    let best = "";
    for (const [value, count] of tally) {
      if (count > top) {
        top = count;
        best = value;
      }
    }
    counts[team] = top;
    majority[team] = best;
    points[team] = top * WAVE_POINT;
  }

  let winner = "";
  if (counts.A > counts.B) winner = "A";
  else if (counts.B > counts.A) winner = "B";

  const endsAt = new Date(nowMs() + REVEAL_SECONDS * 1000).toISOString();
  const updatedTurn = await database.entities.PartyTurn.update(turn.id, {
    phase: "reveal",
    resolved: true,
    winner_team: winner,
    points: Math.max(points.A, points.B),
    ends_at: endsAt,
    score_a_after: Number(party.score_a || 0) + points.A,
    score_b_after: Number(party.score_b || 0) + points.B,
  });
  await bumpRoom(database, party, {
    score_a: Number(party.score_a || 0) + points.A,
    score_b: Number(party.score_b || 0) + points.B,
    phase: "reveal",
    phase_ends_at: endsAt,
  });
  return { turn: updatedTurn, points, majority, winner };
}

/** انتقال آلي عند انتهاء وقت المرحلة. يعيد الحالة المحدثة للغرفة والدور. */
async function advanceParty(database, party, players) {
  if (party.status !== "playing" || !party.current_turn_id) return { party, turn: null };
  const turn = await database.entities.PartyTurn.get(party.current_turn_id).catch(() => null);
  if (!turn) return { party, turn: null };

  const ends = turn.ends_at ? new Date(turn.ends_at).getTime() : 0;
  if (!ends || nowMs() < ends) return { party, turn };

  // قراءة أحدث نسخة من الغرفة قبل أي انتقال، حتى لا يتقدم دورين بضغطتين متزامنتين.
  const fresh = await database.entities.PartyRoom.get(party.id).catch(() => party);
  if (fresh.current_turn_id !== turn.id) {
    return { party: fresh, turn: await database.entities.PartyTurn.get(fresh.current_turn_id).catch(() => null) };
  }

  if (isExtraMode(turn.mode)) {
    if (turn.phase === "reveal") return nextTurn(database, fresh, players);
    const advanced = await advanceExtraPhase(database, fresh, turn, players, extraApi);
    return advanced || { party: fresh, turn };
  }

  if (turn.phase === "pick") {
    const options = turn.word_options || [];
    const word = options[Math.floor(Math.random() * options.length)] || "شمس";
    const updated = await setTurnPhase(database, fresh, turn, {
      word,
      phase: "drawing",
      ends_at: new Date(nowMs() + DRAW_SECONDS * 1000).toISOString(),
    });
    return { party: { ...fresh, phase: "drawing" }, turn: updated };
  }

  if (turn.phase === "drawing") {
    const updated = await setTurnPhase(database, fresh, turn, {
      phase: "steal",
      steal_team: turn.team === "A" ? "B" : "A",
      ends_at: new Date(nowMs() + STEAL_SECONDS * 1000).toISOString(),
    });
    return { party: { ...fresh, phase: "steal" }, turn: updated };
  }

  if (turn.phase === "steal") {
    const updated = await setTurnPhase(database, fresh, turn, {
      phase: "reveal",
      resolved: true,
      ends_at: new Date(nowMs() + REVEAL_SECONDS * 1000).toISOString(),
    });
    return { party: { ...fresh, phase: "reveal" }, turn: updated };
  }

  if (turn.phase === "answering") {
    const result = await resolveWave(database, fresh, turn);
    return { party: { ...fresh, phase: "reveal" }, turn: result.turn };
  }

  if (turn.phase === "reveal") {
    return nextTurn(database, fresh, players);
  }

  return { party: fresh, turn };
}

/** المنافسون الافتراضيون: يختارون أو يخمّنون بعد ثوانٍ من بداية الدور. */
async function runBots(database, party, players, turn) {
  const bots = players.filter((player) => player.is_bot);
  if (!bots.length || !turn) return false;
  if (isExtraMode(turn.mode)) return runExtraBots(database, party, players, turn, extraApi);

  const existing = asList(await database.entities.PartyGuess.filter({ turn_id: turn.id }));
  const started = new Date(turn.started_at || 0).getTime();
  const elapsed = nowMs() - started;
  let wrote = false;

  if (party.mode === "wave" && turn.phase === "answering" && elapsed > 6000) {
    for (const bot of bots) {
      if (existing.some((guess) => guess.user_id === bot.user_id)) continue;
      const options = turn.options || [];
      const option = options[Math.floor(Math.random() * options.length)];
      if (!option) continue;
      await database.entities.PartyGuess.create({
        party_id: party.id,
        turn_id: turn.id,
        round_index: turn.round_index,
        user_id: bot.user_id,
        name: bot.name,
        team: bot.team,
        kind: "pick",
        value: option,
        is_correct: true,
        verdict: "auto",
        points: 0,
      });
      wrote = true;
    }
    if (wrote) await maybeResolveWave(database, party, turn, players);
    return wrote;
  }

  if (party.mode === "draw") {
    const guessTeam = turn.phase === "drawing" ? turn.team : turn.phase === "steal" ? turn.steal_team : "";
    if (!guessTeam || !turn.word) return false;
    const waiting = bots.filter(
      (bot) => bot.team === guessTeam && !existing.some((guess) => guess.user_id === bot.user_id),
    );
    if (elapsed < 9000 || !waiting.length) return false;
    const bot = waiting[0];
    const right = Math.random() < 0.35;
    const value = right ? turn.word : DRAW_WORDS[Math.floor(Math.random() * DRAW_WORDS.length)].word;
    const guess = await database.entities.PartyGuess.create({
      party_id: party.id,
      turn_id: turn.id,
      round_index: turn.round_index,
      user_id: bot.user_id,
      name: bot.name,
      team: bot.team,
      value,
      is_correct: right,
      verdict: "auto",
      points: right ? (turn.phase === "steal" ? STEAL_POINTS : DRAW_POINTS) : 0,
    });
    if (right) await resolveDraw(database, party, turn, bot, bot.team);
    return !!guess;
  }

  return false;
}

async function leavePartyInternal(database, party, userId) {
  const players = await loadPlayers(database, party.id);
  const me = players.find((player) => player.user_id === userId);
  if (!me) return;
  await database.entities.PartyPlayer.delete(me.id);
  const rest = players.filter((player) => player.id !== me.id);
  if (!rest.length) {
    await database.entities.PartyGuess.deleteMany({ party_id: party.id }).catch(() => null);
    await database.entities.PartyTurn.deleteMany({ party_id: party.id }).catch(() => null);
    await database.entities.PartyRoom.delete(party.id).catch(() => null);
    return;
  }
  if (me.is_host) {
    const nextHost = rest.find((player) => !player.is_bot) || rest[0];
    await database.entities.PartyPlayer.update(nextHost.id, { is_host: true });
    await database.entities.PartyRoom.update(party.id, { host_user_id: nextHost.user_id, host_name: nextHost.name });
  }
}

async function balanceTeams(database, players) {
  const ordered = [...players].sort(
    (a, b) => new Date(a.joined_at || 0).getTime() - new Date(b.joined_at || 0).getTime(),
  );
  const updates = [];
  ordered.forEach((player, index) => {
    const team = index % 2 === 0 ? "A" : "B";
    if (player.team !== team) updates.push({ id: player.id, team });
  });
  if (updates.length) await database.entities.PartyPlayer.bulkUpdate(updates);
}

/* -------------------------------- إنشاء اللعبة -------------------------------- */

export const createParty = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      mode: z.enum(["draw", "wave", "taboo", "side", "court", "silent"]),
      contentSet: z.enum(["egyptian", "arab"]).optional(),
      teamMode: z.enum(["rooms", "solo"]),
      roomCode: z.string().max(12).optional(),
      rounds: z.number().int().min(2).max(9).optional(),
      nickname: z.string().max(24).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const database = db(context);
    const user = context.user;

    // اللاعب في لعبة واحدة: نغادر غرف الانتظار القديمة ونمنع الازدواج مع مباراة جارية.
    const mine = asList(await database.entities.PartyPlayer.filter({ user_id: user.id }));
    for (const row of mine) {
      const previous = await database.entities.PartyRoom.get(row.party_id).catch(() => null);
      if (!previous) continue;
      if (previous.status === "playing") return { ok: false, error: "أنت في لعبة جارية. أكملها الأول." };
      if (previous.status === "waiting") await leavePartyInternal(database, previous, user.id);
    }

    let sourceRoom = null;
    if (data.teamMode === "rooms") {
      const code = digits(data.roomCode);
      if (code.length !== 6) return { ok: false, error: "كود غرفة الانتظار ٦ أرقام." };
      const rooms = asList(await database.entities.Room.filter({ code, status: "waiting" }));
      sourceRoom = rooms[0] || null;
      if (!sourceRoom) return { ok: false, error: "مفيش غرفة انتظار بالكود ده. اتأكد إنها لسه مفتوحة." };
      const members = asList(await database.entities.RoomPlayer.filter({ room_id: sourceRoom.id }));
      if (!members.some((member) => member.user_id === user.id)) {
        return { ok: false, error: "أنت مش منضم للغرفة دي." };
      }
    }

    const code = await freeCode(database);
    if (!code) return { ok: false, error: "تعذّر تجهيز كود للعبة. حاول تاني." };

    const playerName = cleanName(data.nickname, displayName(user, user.email || "لاعب"));
    const rounds = data.rounds ?? (data.mode === "wave" || data.mode === "side" ? 6 : 4);

    const party = await database.entities.PartyRoom.create({
      code,
      mode: data.mode,
      content_set: data.mode === "silent" ? data.contentSet || "egyptian" : "",
      team_mode: data.teamMode,
      source_room_code: sourceRoom?.code || "",
      status: "waiting",
      host_user_id: user.id,
      host_name: playerName,
      rounds,
      round_index: 0,
      total_turns: 0,
      current_turn_id: "",
      phase: "lobby",
      phase_ends_at: "",
      team_a_name: sourceRoom?.team_a_name || "الفريق البنفسجي",
      team_b_name: sourceRoom?.team_b_name || "الفريق الأزرق",
      score_a: 0,
      score_b: 0,
      sync_tick: 1,
      last_activity: iso(),
      finished_at: "",
    });

    if (sourceRoom) {
      const members = asList(await database.entities.RoomPlayer.filter({ room_id: sourceRoom.id })).sort(
        (a, b) => new Date(a.joined_at || 0).getTime() - new Date(b.joined_at || 0).getTime(),
      );
      const rows = members
        .filter((member) => !member.is_referee && (member.team === "A" || member.team === "B"))
        .map((member) => ({
          party_id: party.id,
          user_id: member.user_id,
          name: member.name || "لاعب",
          avatar_url: member.avatar_url || "",
          team: member.team,
          is_host: member.user_id === user.id,
          is_bot: false,
          joined_at: member.joined_at || iso(),
          last_seen: iso(),
        }));
      if (!rows.some((row) => row.user_id === user.id)) {
        rows.unshift({
          party_id: party.id,
          user_id: user.id,
          name: playerName,
          avatar_url: user.avatar_url || "",
          team: "A",
          is_host: true,
          is_bot: false,
          joined_at: iso(),
          last_seen: iso(),
        });
      }
      if (rows.length) await database.entities.PartyPlayer.bulkCreate(rows);
    } else {
      await database.entities.PartyPlayer.create({
        party_id: party.id,
        user_id: user.id,
        name: playerName,
        avatar_url: user.avatar_url || "",
        team: "A",
        is_host: true,
        is_bot: false,
        joined_at: iso(),
        last_seen: iso(),
      });
    }

    return { ok: true, partyId: party.id, code };
  });

/* -------------------------------- الانضمام والمغادرة -------------------------------- */

export const joinParty = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ code: z.string().max(12), nickname: z.string().max(24).optional() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const user = context.user;
    const code = digits(data.code);
    if (code.length !== 6) return { ok: false, error: "كود اللعبة ٦ أرقام." };

    const found = asList(await database.entities.PartyRoom.filter({ code, status: { $in: ["waiting", "playing"] } }));
    const party = found[0];
    if (!party) return { ok: false, error: "مفيش لعبة بالكود ده." };

    const players = await loadPlayers(database, party.id);
    const existing = players.find((player) => player.user_id === user.id);
    if (existing) return { ok: true, partyId: party.id };

    if (party.status !== "waiting") return { ok: false, error: "اللعبة بدأت بالفعل." };
    if (players.length >= MAX_PLAYERS) return { ok: false, error: "اللعبة كاملة (١٠ لاعبين)." };

    // اللاعب الجديد يدخل الفريق الأقل عدداً حتى تبقى الفرق متوازنة في كل الأنماط.
    const counts = { A: teamOf(players, "A").length, B: teamOf(players, "B").length };
    const team = counts.A <= counts.B ? "A" : "B";

    await database.entities.PartyPlayer.create({
      party_id: party.id,
      user_id: user.id,
      name: cleanName(data.nickname, displayName(user, user.email || "لاعب")),
      avatar_url: user.avatar_url || "",
      team,
      is_host: false,
      is_bot: false,
      joined_at: iso(),
      last_seen: iso(),
    });
    await bumpRoom(database, party, {});
    return { ok: true, partyId: party.id };
  });

export const leaveParty = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party) return { ok: true };
    await leavePartyInternal(database, party, context.user.id);
    return { ok: true };
  });

/* -------------------------------- تجهيز الغرفة -------------------------------- */

export const movePartyPlayer = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string(), playerId: z.string(), team: z.enum(["A", "B"]) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party) return { ok: false, error: "اللعبة غير موجودة." };
    if (party.status !== "waiting") return { ok: false, error: "التوزيع اتقفل بعد بدء اللعبة." };
    if (party.host_user_id !== context.user.id) return { ok: false, error: "المضيف وحده يوزّع اللاعبين." };
    await database.entities.PartyPlayer.update(data.playerId, { team: data.team });
    await bumpRoom(database, party, {});
    return { ok: true };
  });

export const renamePartyTeam = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string(), team: z.enum(["A", "B"]), name: z.string().max(24) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party) return { ok: false, error: "اللعبة غير موجودة." };
    if (party.host_user_id !== context.user.id) return { ok: false, error: "المضيف وحده يغيّر الاسم." };
    const name = String(data.name || "").replace(/\s+/g, " ").trim().slice(0, 20);
    if (name.length < 2) return { ok: false, error: "اكتب اسم من حرفين على الأقل." };
    await database.entities.PartyRoom.update(party.id, {
      [data.team === "A" ? "team_a_name" : "team_b_name"]: name,
      sync_tick: Number(party.sync_tick || 0) + 1,
    });
    return { ok: true };
  });

export const addPartyBots = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string(), count: z.number().int().min(1).max(9) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party) return { ok: false, error: "اللعبة غير موجودة." };
    if (party.status !== "waiting") return { ok: false, error: "اللعبة بدأت." };
    if (party.host_user_id !== context.user.id) return { ok: false, error: "المضيف وحده يضيف منافسين." };

    const players = await loadPlayers(database, party.id);
    const free = MAX_PLAYERS - players.length;
    if (free <= 0) return { ok: false, error: "اللعبة كاملة." };
    const used = players.filter((player) => player.is_bot).map((player) => player.name);
    const names = BOT_NAMES.filter((name) => !used.includes(name)).slice(0, Math.min(free, data.count));

    const counts = { A: teamOf(players, "A").length, B: teamOf(players, "B").length };
    const rows = names.map((name) => {
      const team = counts.A <= counts.B ? "A" : "B";
      counts[team] += 1;
      return {
        party_id: party.id,
        user_id: `bot-${party.id}-${Math.random().toString(36).slice(2, 8)}`,
        name,
        avatar_url: "",
        team,
        is_host: false,
        is_bot: true,
        joined_at: iso(),
        last_seen: iso(),
      };
    });
    if (rows.length) await database.entities.PartyPlayer.bulkCreate(rows);
    await bumpRoom(database, party, {});
    return { ok: true };
  });

export const removePartyBots = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party) return { ok: false, error: "اللعبة غير موجودة." };
    if (party.host_user_id !== context.user.id) return { ok: false, error: "المضيف وحده يحذف المنافسين." };
    const players = await loadPlayers(database, party.id);
    const bots = players.filter((player) => player.is_bot);
    if (bots.length) await database.entities.PartyPlayer.deleteMany({ party_id: party.id, is_bot: true });
    await bumpRoom(database, party, {});
    return { ok: true };
  });

export const startParty = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party) return { ok: false, error: "اللعبة غير موجودة." };
    if (party.host_user_id !== context.user.id) return { ok: false, error: "المضيف وحده يبدأ اللعبة." };
    if (party.status !== "waiting") return { ok: false, error: "اللعبة بدأت بالفعل." };

    let players = await loadPlayers(database, party.id);
    if (party.team_mode === "solo") {
      await balanceTeams(database, players);
      players = await loadPlayers(database, party.id);
    }

    if (!teamOf(players, "A").length || !teamOf(players, "B").length) {
      return { ok: false, error: "كل فريق محتاج لاعب واحد على الأقل." };
    }

    const rounds = Math.max(2, Number(party.rounds || 4));

    // مخزون المحتوى: عناصر لم تتكرر قبل كده، ولو خلص يولّد المحرك عناصر جديدة
    // ويحفظها لبقية المباريات حتى لا يزهق اللاعب من نفس الأسئلة.
    const wordTurn = party.mode === "draw" || party.mode === "taboo" || party.mode === "silent";
    const turnCount = wordTurn ? rounds * 2 : rounds;
    const variant = party.mode === "silent" ? party.content_set || "egyptian" : "";
    const viewers = players.filter((player) => !player.is_bot).map((player) => player.user_id);
    const pack = await loadContentPack(
      database,
      party.mode,
      turnCount * (wordTurn ? 3 : 1),
      variant,
      viewers,
    ).catch(() => []);

    let turns = [];
    if (isExtraMode(party.mode)) {
      turns = buildExtraTurns(party, rounds, difficultyForRound, pack);
    } else if (party.mode === "draw") {
      let seq = 0;
      for (let round = 1; round <= rounds; round += 1) {
        for (const team of ["A", "B"]) {
          seq += 1;
          const fresh = pack.splice(0, 3).map((item) => item?.word).filter(Boolean);
          turns.push({
            party_id: party.id,
            seq,
            round_index: round,
            mode: "draw",
            team,
            phase: "pending",
            word: "",
            word_options: fresh.length === 3 ? fresh : pickDrawWords(3, difficultyForRound(round)),
            drawing: "",
            resolved: false,
            started_at: "",
            ends_at: "",
          });
        }
      }
    } else {
      const used = [];
      for (let round = 1; round <= rounds; round += 1) {
        const fresh = pack.shift();
        const question =
          fresh?.question && (fresh.options || []).length >= 2 ? { question: fresh.question, options: fresh.options } : pickWaveQuestion(used);
        if (question.id) used.push(question.id);
        turns.push({
          party_id: party.id,
          seq: round,
          round_index: round,
          mode: "wave",
          team: "all",
          phase: "pending",
          question: question.question,
          options: question.options,
          resolved: false,
        });
      }
    }

    await database.entities.PartyTurn.bulkCreate(turns);
    const created = asList(await database.entities.PartyTurn.filter({ party_id: party.id })).sort((a, b) => a.seq - b.seq);
    const first = created[0];
    if (!first) return { ok: false, error: "تعذّر تجهيز الأدوار. حاول تاني." };

    await database.entities.PartyRoom.update(party.id, {
      total_turns: created.length,
      round_index: first.round_index,
      status: "playing",
    });
    const fresh = await database.entities.PartyRoom.get(party.id);
    await activateTurn(database, fresh, first, players);
    return { ok: true };
  });

/* -------------------------------- اللعب -------------------------------- */

export const pickDrawWord = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string(), word: z.string().max(40) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party?.current_turn_id) return { ok: false, error: "مفيش دور شغّال." };
    const turn = await database.entities.PartyTurn.get(party.current_turn_id).catch(() => null);
    if (!turn || turn.phase !== "pick") return { ok: false, error: "الاختيار اتقفل." };
    if (turn.drawer_user_id !== context.user.id) return { ok: false, error: "الرسّام وحده يختار الكلمة." };
    if (!(turn.word_options || []).includes(data.word)) return { ok: false, error: "الكلمة مش من الخيارات." };

    await setTurnPhase(database, party, turn, {
      word: data.word,
      phase: "drawing",
      ends_at: new Date(nowMs() + DRAW_SECONDS * 1000).toISOString(),
    });
    return { ok: true };
  });

export const savePartyDrawing = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string(), drawing: z.string().max(60000) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party?.current_turn_id) return { ok: false };
    const turn = await database.entities.PartyTurn.get(party.current_turn_id).catch(() => null);
    if (!turn || turn.phase !== "drawing") return { ok: false };
    if (turn.drawer_user_id !== context.user.id) return { ok: false };
    await database.entities.PartyTurn.update(turn.id, { drawing: data.drawing });
    return { ok: true };
  });

export const submitPartyGuess = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string(), text: z.string().min(1).max(40) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party?.current_turn_id) return { ok: false, error: "مفيش دور شغّال." };
    const players = await loadPlayers(database, party.id);
    const me = players.find((player) => player.user_id === context.user.id);
    if (!me) return { ok: false, error: "أنت مش في اللعبة." };

    const turn = await database.entities.PartyTurn.get(party.current_turn_id).catch(() => null);
    if (!turn) return { ok: false, error: "مفيش دور شغّال." };
    const team =
      turn.phase === "drawing" || turn.phase === "describe" || turn.phase === "act"
        ? turn.team
        : turn.phase === "steal"
          ? turn.steal_team
          : "";
    if (!team) return { ok: false, error: "وقت التخمين خلص." };
    if (me.team !== team) return { ok: false, error: "دور فريق تاني دلوقتي." };
    if (me.user_id === turn.drawer_user_id) return { ok: false, error: "الرسّام مبيخمّنش." };

    const text = String(data.text || "").replace(/\s+/g, " ").trim().slice(0, 40);
    if (!text) return { ok: false, error: "اكتب تخمينك الأول." };

    const correct = normalize(text) === normalize(turn.word);
    await database.entities.PartyGuess.create({
      party_id: party.id,
      turn_id: turn.id,
      round_index: turn.round_index,
      user_id: me.user_id,
      name: me.name,
      team: me.team,
      kind: "guess",
      value: text,
      is_correct: correct,
      verdict: "auto",
      points: 0,
    });

    if (correct) {
      const result = await resolveDraw(database, party, turn, me, me.team);
      return { ok: true, correct: true, points: result.points };
    }
    return { ok: true, correct: false };
  });

export const submitPartyPick = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string(), option: z.string().max(60) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party?.current_turn_id) return { ok: false, error: "مفيش دور شغّال." };
    const players = await loadPlayers(database, party.id);
    const me = players.find((player) => player.user_id === context.user.id);
    if (!me) return { ok: false, error: "أنت مش في اللعبة." };

    const turn = await database.entities.PartyTurn.get(party.current_turn_id).catch(() => null);
    if (!turn || turn.phase !== "answering") return { ok: false, error: "الاختيار اتقفل." };
    if (!(turn.options || []).includes(data.option)) return { ok: false, error: "الاختيار مش متاح." };

    const existing = asList(await database.entities.PartyGuess.filter({ turn_id: turn.id, user_id: me.user_id }))[0];
    if (existing) await database.entities.PartyGuess.update(existing.id, { value: data.option });
    else
      await database.entities.PartyGuess.create({
        party_id: party.id,
        turn_id: turn.id,
        round_index: turn.round_index,
        user_id: me.user_id,
        name: me.name,
        team: me.team,
        kind: "pick",
        value: data.option,
        is_correct: true,
        verdict: "auto",
        points: 0,
      });

    await maybeResolveWave(database, party, turn, players);
    return { ok: true };
  });

/** تحكيم المضيف: اعتماد تخمين صحيح يدوياً لو النظام ما التقطهوش. */
export const judgePartyGuess = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string(), guessId: z.string(), correct: z.boolean() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party) return { ok: false, error: "اللعبة غير موجودة." };
    if (party.host_user_id !== context.user.id && context.user.role !== "admin") {
      return { ok: false, error: "المضيف وحده يحكم على الإجابات." };
    }
    const guess = await database.entities.PartyGuess.get(data.guessId).catch(() => null);
    if (!guess || guess.party_id !== party.id) return { ok: false, error: "الإجابة غير موجودة." };
    const turn = await database.entities.PartyTurn.get(guess.turn_id).catch(() => null);
    if (!turn) return { ok: false, error: "الدور انتهى." };

    if (!data.correct) {
      await database.entities.PartyGuess.update(guess.id, { is_correct: false, verdict: "manual_no" });
      return { ok: true };
    }

    await database.entities.PartyGuess.update(guess.id, { is_correct: true, verdict: "manual_ok" });
    if (!turn.resolved || !turn.winner_team) {
      await resolveDraw(database, party, turn, { user_id: guess.user_id, name: guess.name }, guess.team);
    }
    return { ok: true };
  });

export const nextPartyTurn = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party) return { ok: false, error: "اللعبة غير موجودة." };
    if (party.host_user_id !== context.user.id) return { ok: false, error: "المضيف وحده ينقل الدور." };
    const players = await loadPlayers(database, party.id);
    await nextTurn(database, party, players);
    return { ok: true };
  });

/* ------------------------------ ممنوع تقولها ------------------------------ */

export const pickTabooWord = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string(), word: z.string().max(40) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party?.current_turn_id) return { ok: false, error: "مفيش دور شغّال." };
    const turn = await database.entities.PartyTurn.get(party.current_turn_id).catch(() => null);
    if (!turn || turn.mode !== "taboo" || turn.phase !== "pick") return { ok: false, error: "الاختيار اتقفل." };
    if (turn.drawer_user_id !== context.user.id) return { ok: false, error: "الشارح وحده يختار الكلمة." };
    if (!(turn.word_options || []).includes(data.word)) return { ok: false, error: "الكلمة مش من الخيارات." };

    await setTurnPhase(database, party, turn, {
      word: data.word,
      banned_words: parseOptionMeta(turn.option_meta)[data.word] || tabooBanned(data.word),
      phase: "describe",
      ends_at: new Date(nowMs() + TABOO_SECONDS * 1000).toISOString(),
    });
    return { ok: true };
  });

/* ------------------------------ بدون كلام ------------------------------ */

export const pickSilentWord = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string(), word: z.string().max(60) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party?.current_turn_id) return { ok: false, error: "مفيش دور شغّال." };
    const turn = await database.entities.PartyTurn.get(party.current_turn_id).catch(() => null);
    if (!turn || turn.mode !== "silent" || turn.phase !== "pick") return { ok: false, error: "الاختيار اتقفل." };
    if (turn.drawer_user_id !== context.user.id) return { ok: false, error: "الممثل وحده يختار العنصر." };
    if (!(turn.word_options || []).includes(data.word)) return { ok: false, error: "العنصر مش من الخيارات." };

    await setTurnPhase(database, party, turn, {
      word: data.word,
      phase: "act",
      ends_at: new Date(nowMs() + SILENT_ACT_SECONDS * 1000).toISOString(),
    });
    return { ok: true };
  });

/* ------------------------------ بدّل مكانك ------------------------------ */

export const submitSidePick = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string(), option: z.string().max(60) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party?.current_turn_id) return { ok: false, error: "مفيش دور شغّال." };
    const players = await loadPlayers(database, party.id);
    const me = players.find((player) => player.user_id === context.user.id);
    if (!me) return { ok: false, error: "أنت مش في اللعبة." };

    const turn = await database.entities.PartyTurn.get(party.current_turn_id).catch(() => null);
    if (!turn || turn.mode !== "side" || turn.phase !== "choosing") {
      return { ok: false, error: "الاختيار اتقفل." };
    }
    if (!(turn.options || []).includes(data.option)) return { ok: false, error: "الاختيار مش متاح." };

    const existing = asList(
      await database.entities.PartyGuess.filter({ turn_id: turn.id, user_id: me.user_id, kind: "pick" }),
    )[0];
    if (existing) await database.entities.PartyGuess.update(existing.id, { value: data.option });
    else
      await database.entities.PartyGuess.create({
        party_id: party.id,
        turn_id: turn.id,
        round_index: turn.round_index,
        user_id: me.user_id,
        name: me.name,
        team: me.team,
        kind: "pick",
        value: data.option,
        is_correct: true,
        verdict: "auto",
        points: 0,
      });

    await maybeResolveExtra(database, party, turn, players, extraApi);
    return { ok: true };
  });

/* -------------------------------- المحكمة -------------------------------- */

export const submitCourtArgument = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string(), text: z.string().min(1).max(140) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party?.current_turn_id) return { ok: false, error: "مفيش دور شغّال." };
    const players = await loadPlayers(database, party.id);
    const me = players.find((player) => player.user_id === context.user.id);
    if (!me) return { ok: false, error: "أنت مش في اللعبة." };

    const turn = await database.entities.PartyTurn.get(party.current_turn_id).catch(() => null);
    if (!turn || turn.mode !== "court" || turn.phase !== "debate") {
      return { ok: false, error: "وقت المرافعة خلص." };
    }

    const text = String(data.text || "").replace(/\s+/g, " ").trim().slice(0, 140);
    if (!text) return { ok: false, error: "اكتب مرافعتك الأول." };

    const existing = asList(
      await database.entities.PartyGuess.filter({ turn_id: turn.id, user_id: me.user_id, kind: "argument" }),
    )[0];
    if (existing) await database.entities.PartyGuess.update(existing.id, { value: text });
    else
      await database.entities.PartyGuess.create({
        party_id: party.id,
        turn_id: turn.id,
        round_index: turn.round_index,
        user_id: me.user_id,
        name: me.name,
        team: me.team,
        kind: "argument",
        value: text,
        is_correct: true,
        verdict: "auto",
        points: 0,
      });

    return { ok: true };
  });

export const submitCourtVote = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string(), team: z.enum(["A", "B"]) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party?.current_turn_id) return { ok: false, error: "مفيش دور شغّال." };
    const players = await loadPlayers(database, party.id);
    const me = players.find((player) => player.user_id === context.user.id);
    if (!me) return { ok: false, error: "أنت مش في اللعبة." };

    const turn = await database.entities.PartyTurn.get(party.current_turn_id).catch(() => null);
    if (!turn || turn.mode !== "court" || turn.phase !== "voting") {
      return { ok: false, error: "التصويت اتقفل." };
    }
    if (!me.team || me.team === data.team) return { ok: false, error: "صوّت للفريق التاني." };

    const existing = asList(
      await database.entities.PartyGuess.filter({ turn_id: turn.id, user_id: me.user_id, kind: "vote" }),
    )[0];
    if (existing) await database.entities.PartyGuess.update(existing.id, { value: data.team });
    else
      await database.entities.PartyGuess.create({
        party_id: party.id,
        turn_id: turn.id,
        round_index: turn.round_index,
        user_id: me.user_id,
        name: me.name,
        team: me.team,
        kind: "vote",
        value: data.team,
        is_correct: true,
        verdict: "auto",
        points: 0,
      });

    await maybeResolveExtra(database, party, turn, players, extraApi);
    return { ok: true };
  });

/* -------------------------------- الحالة -------------------------------- */

function waveResult(players, guesses) {
  const result = { A: { majority: "", count: 0, points: 0, picks: [] }, B: { majority: "", count: 0, points: 0, picks: [] } };
  for (const team of ["A", "B"]) {
    const teamGuesses = guesses.filter((guess) => guess.team === team);
    const tally = new Map();
    teamGuesses.forEach((guess) => tally.set(guess.value, (tally.get(guess.value) || 0) + 1));
    let top = 0;
    let best = "";
    for (const [value, count] of tally) {
      if (count > top) {
        top = count;
        best = value;
      }
    }
    result[team] = {
      majority: best,
      count: top,
      points: top * WAVE_POINT,
      picks: players
        .filter((player) => player.team === team)
        .map((player) => ({
          name: player.name,
          isBot: !!player.is_bot,
          value: teamGuesses.find((guess) => guess.user_id === player.user_id)?.value || "",
        })),
    };
  }
  return result;
}

export const getPartyState = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    let party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party) return { ok: false, error: "اللعبة غير موجودة أو اتقفلت." };

    let players = await loadPlayers(database, party.id);
    const me = players.find((player) => player.user_id === context.user.id);
    if (!me) return { ok: false, error: "أنت مش في اللعبة دي." };

    const now = nowMs();
    if (!me.last_seen || now - new Date(me.last_seen).getTime() > 10000) {
      await database.entities.PartyPlayer.update(me.id, { last_seen: iso() }).catch(() => null);
    }

    let turn = party.current_turn_id
      ? await database.entities.PartyTurn.get(party.current_turn_id).catch(() => null)
      : null;

    if (party.status === "playing" && turn) {
      if (players.some((player) => player.is_bot)) {
        const acted = await runBots(database, party, players, turn);
        if (acted) {
          party = (await database.entities.PartyRoom.get(party.id).catch(() => party)) || party;
          turn = party.current_turn_id
            ? await database.entities.PartyTurn.get(party.current_turn_id).catch(() => null)
            : null;
        }
      }

      // إغلاق مبكر في الأنماط الجماعية لما كل اللاعبين يشاركوا.
      if (turn && isExtraMode(turn.mode) && turn.phase !== "reveal") {
        const closed = await maybeResolveExtra(database, party, turn, players, extraApi);
        if (closed) {
          party = closed.party;
          turn = closed.turn;
        }
      }

      const ends = turn?.ends_at ? new Date(turn.ends_at).getTime() : 0;
      const grace = me.is_host ? 0 : 4000;
      if (ends && nowMs() > ends + grace) {
        const advanced = await advanceParty(database, party, players);
        party = advanced.party;
        turn = advanced.turn;
        players = await loadPlayers(database, party.id);
      }
    }

    const state = {
      party: {
        id: party.id,
        code: party.code,
        mode: party.mode,
        teamMode: party.team_mode,
        sourceRoomCode: party.source_room_code || "",
        status: party.status,
        rounds: Number(party.rounds || 0),
        roundIndex: Number(party.round_index || 0),
        totalTurns: Number(party.total_turns || 0),
        scoreA: Number(party.score_a || 0),
        scoreB: Number(party.score_b || 0),
        teamNames: {
          A: party.team_a_name || "الفريق البنفسجي",
          B: party.team_b_name || "الفريق الأزرق",
        },
        hostName: party.host_name || "",
        phase: party.phase || "",
        phaseEndsAt: party.phase_ends_at || "",
        syncTick: Number(party.sync_tick || 0),
      },
      me: {
        playerId: me.id,
        userId: me.user_id,
        name: me.name,
        team: me.team || "",
        isHost: !!me.is_host,
      },
      players: players.map((player) => ({
        id: player.id,
        userId: player.user_id,
        name: player.name,
        team: player.team || "",
        avatarUrl: player.avatar_url || "",
        isHost: !!player.is_host,
        isBot: !!player.is_bot,
        isMe: player.user_id === context.user.id,
        online:
          !!player.is_bot ||
          player.user_id === context.user.id ||
          (!!player.last_seen && nowMs() - new Date(player.last_seen).getTime() < 20000),
      })),
      turn: null,
      serverNow: iso(),
    };

    if (party.status === "waiting") return { ok: true, state };
    if (party.status === "finished" || !turn) return { ok: true, state };

    const guesses = asList(await database.entities.PartyGuess.filter({ turn_id: turn.id }));
    const revealed = turn.phase === "reveal" || !!turn.resolved;
    const isDrawer = turn.drawer_user_id === me.user_id;
    const guessTeam =
      turn.phase === "drawing" || turn.phase === "describe" || turn.phase === "act"
        ? turn.team
        : turn.phase === "steal"
          ? turn.steal_team
          : "";
    const wordGuesses = guesses.filter((guess) => (guess.kind || "guess") === "guess");
    const wavePicks = guesses.filter(
      (guess) => guess.kind === "pick" || (turn.mode === "wave" && !guess.kind),
    );
    const sidePicks = guesses.filter((guess) => guess.kind === "pick");
    const argumentsList = guesses.filter((guess) => guess.kind === "argument");
    const votes = guesses.filter((guess) => guess.kind === "vote");

    state.turn = {
      id: turn.id,
      seq: Number(turn.seq || 0),
      roundIndex: Number(turn.round_index || 0),
      mode: turn.mode,
      team: turn.team,
      phase: turn.phase,
      startedAt: turn.started_at || "",
      endsAt: turn.ends_at || "",
      drawerName: turn.drawer_name || "",
      drawerUserId: turn.drawer_user_id || "",
      isDrawer,
      resolved: !!turn.resolved,
      winnerTeam: turn.winner_team || "",
      points: Number(turn.points || 0),
      stealTeam: turn.steal_team || "",
      answeredByName: turn.answered_by_name || "",
      word: isDrawer || revealed ? turn.word || "" : "",
      wordLength: turn.word ? turn.word.length : 0,
      wordOptions: isDrawer && turn.phase === "pick" ? turn.word_options || [] : [],
      question: turn.question || "",
      options: turn.options || [],
      drawing: turn.drawing || "",
      canPick: isDrawer && turn.phase === "pick",
      canDraw: isDrawer && turn.phase === "drawing",
      canGuess: !isDrawer && !!guessTeam && me.team === guessTeam,
      canJudge:
        !!me.is_host && (turn.mode === "draw" || turn.mode === "taboo" || turn.mode === "silent"),
      guesses: wordGuesses.map((guess) => ({
        id: guess.id,
        name: guess.name,
        team: guess.team,
        value: guess.value,
        isCorrect: !!guess.is_correct,
        verdict: guess.verdict || "auto",
      })),
      myGuess: wordGuesses.find((guess) => guess.user_id === me.user_id)?.value || "",
      picks:
        revealed && turn.mode === "wave"
          ? wavePicks.map((pick) => ({ name: pick.name, team: pick.team, value: pick.value }))
          : [],
      answeredCount: turn.mode === "wave" ? wavePicks.length : wordGuesses.length,
      humanCount: players.length,
      result: revealed && turn.mode === "wave" ? waveResult(players, wavePicks) : null,
    };

    const optionMeta = parseOptionMeta(turn.option_meta);

    if (turn.mode === "taboo") {
      const show = isDrawer || revealed;
      state.turn.bannedWords = show ? turn.banned_words || [] : [];
      state.turn.tabooOptions =
        isDrawer && turn.phase === "pick"
          ? (turn.word_options || []).map((word) => ({ word, banned: optionMeta[word] || tabooBanned(word) }))
          : [];
    }

    if (turn.mode === "silent") {
      state.turn.category = optionMeta[turn.word || ""] || silentCategory(turn.word || "");
      state.turn.contentSet = party.content_set === "arab" ? "arab" : "egyptian";
      state.turn.silentOptions =
        isDrawer && turn.phase === "pick"
          ? (turn.word_options || []).map((label) => ({ label, category: optionMeta[label] || silentCategory(label) }))
          : [];
    }

    if (turn.mode === "side") {
      const counts = (turn.options || []).map((option) => ({
        option,
        count: sidePicks.filter((pick) => pick.value === option).length,
      }));
      const distinct = new Set(counts.map((item) => item.count));
      state.turn.myPick = sidePicks.find((pick) => pick.user_id === me.user_id)?.value || "";
      state.turn.pickCount = sidePicks.length;
      state.turn.playerCount = players.length;
      state.turn.sideCounts = revealed ? counts : [];
      state.turn.sidePicks = revealed
        ? sidePicks.map((pick) => ({ name: pick.name, team: pick.team, value: pick.value }))
        : [];
      const minCount = counts.length ? Math.min(...counts.map((entry) => entry.count)) : 0;
      state.turn.minority =
        revealed && distinct.size > 1 && minCount > 0
          ? counts.find((item) => item.count === minCount)?.option || ""
          : "";
    }

    if (turn.mode === "court") {
      state.turn.arguments = argumentsList.map((item) => ({
        id: item.id,
        name: item.name,
        team: item.team,
        value: item.value,
      }));
      state.turn.myArgument = argumentsList.find((item) => item.user_id === me.user_id)?.value || "";
      state.turn.myVote = votes.find((vote) => vote.user_id === me.user_id)?.value || "";
      state.turn.voteCount = votes.length;
      state.turn.canVote = turn.phase === "voting" && !!me.team;
      state.turn.courtVotes = revealed
        ? {
            A: votes.filter((vote) => vote.value === "A").length,
            B: votes.filter((vote) => vote.value === "B").length,
          }
        : null;
    }

    return { ok: true, state };
  });

/** ملخص سريع لغرفة الانتظار أو اللعب: يُستخدم في صفحة الانضمام. */
export const peekParty = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ code: z.string().max(12) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const code = digits(data.code);
    if (code.length !== 6) return { ok: false, error: "كود اللعبة ٦ أرقام." };
    const found = asList(await database.entities.PartyRoom.filter({ code, status: { $in: ["waiting", "playing"] } }));
    const party = found[0];
    if (!party) return { ok: false, error: "مفيش لعبة بالكود ده." };
    const players = await loadPlayers(database, party.id);
    return {
      ok: true,
      partyId: party.id,
      mode: party.mode,
      status: party.status,
      hostName: party.host_name || "",
      playersCount: players.length,
      teamMode: party.team_mode,
    };
  });