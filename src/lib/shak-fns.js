import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { displayName } from "@/lib/user-name";

// «أشك»: لعبة كوتشينة أونلاين، كل لاعب على جهازه، بحد أقصى ٤ لاعبين.
const db = (context) => context.getBase44().asServiceRole;
const asList = (value) => (Array.isArray(value) ? value : value?.items ?? []);
const iso = () => new Date().toISOString();
const nowMs = () => Date.now();

const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];
const SUITS = ["♠", "♥", "♦", "♣"];
const MAX_PLAYERS = 4;
const MIN_PLAYERS = 2;
const HAND_SIZE = 5;
const TURN_SECONDS = 30;
const REVEAL_SECONDS = 7;
const BOT_NAMES = ["نور", "سيف", "لولي", "زيزو"];

const rankOf = (card) => String(card || "").replace(/[♠♥♦♣]/g, "");
const shuffle = (list) => [...list].sort(() => Math.random() - 0.5);
const buildDeck = () => SUITS.flatMap((suit) => RANKS.map((rank) => `${rank}${suit}`));
const parse = (value, fallback) => {
  try {
    const parsed = JSON.parse(value || "null");
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
};

const digits = (value) => String(value ?? "").replace(/[^0-9]/g, "");
const cleanName = (value, fallback) => {
  const text = String(value ?? "").replace(/\s+/g, " ").trim().slice(0, 20);
  return text.length >= 2 ? text : String(fallback || "لاعب").slice(0, 20);
};

async function freeCode(database) {
  for (let attempt = 0; attempt < 14; attempt += 1) {
    const candidate = String(Math.floor(100000 + Math.random() * 900000));
    const taken = asList(
      await database.entities.PartyRoom.filter({ code: candidate, status: { $in: ["waiting", "playing"] } }),
    );
    if (!taken.length) return candidate;
  }
  return "";
}

async function loadPlayers(database, partyId) {
  const rows = asList(await database.entities.PartyPlayer.filter({ party_id: partyId }));
  return rows.sort((a, b) => new Date(a.joined_at || 0).getTime() - new Date(b.joined_at || 0).getTime());
}

function nextAlive(players, fromUserId) {
  const alive = players.filter((player) => player.alive !== false);
  if (!alive.length) return "";
  const index = alive.findIndex((player) => player.user_id === fromUserId);
  if (index === -1) return alive[0].user_id;
  return alive[(index + 1) % alive.length].user_id;
}

/** بدء جولة جديدة: توزيع ٥ ورقات لكل لاعب حي + تحديد النوع المطلوب. */
async function startRound(database, party, players, turnUser) {
  const alive = players.filter((player) => player.alive !== false);
  if (!alive.length) return party;
  let deck = parse(party.deck, []);
  if (!Array.isArray(deck) || deck.length < alive.length * HAND_SIZE) deck = shuffle(buildDeck());

  const updates = alive.map((player) => ({ id: player.id, hand: JSON.stringify(deck.splice(0, HAND_SIZE)) }));
  if (updates.length) await database.entities.PartyPlayer.bulkUpdate(updates);

  const rank = RANKS[Math.floor(Math.random() * RANKS.length)];
  const first = alive.some((player) => player.user_id === turnUser) ? turnUser : alive[0].user_id;

  return database.entities.PartyRoom.update(party.id, {
    status: "playing",
    phase: "turn",
    declared_rank: rank,
    deck: JSON.stringify(deck),
    last_play: "",
    reveal: "",
    turn_user_id: first,
    phase_ends_at: new Date(nowMs() + TURN_SECONDS * 1000).toISOString(),
    round_index: Number(party.round_index || 0) + 1,
    sync_tick: Number(party.sync_tick || 0) + 1,
    last_activity: iso(),
  });
}

/** إنزال ١-٣ ورقات مع ادعاء إنهم من النوع المطلوب. */
async function playCards(database, party, player, players, cardIds) {
  const hand = parse(player.hand, []);
  const cards = cardIds.filter((id) => hand.includes(id));
  if (!cards.length) return { ok: false, error: "اختار ورقة واحدة على الأقل من إيدك." };
  if (cards.length > 3) return { ok: false, error: "أقصى حاجة ٣ ورقات في المرة." };

  await database.entities.PartyPlayer.update(player.id, {
    hand: JSON.stringify(hand.filter((id) => !cards.includes(id))),
  });

  await database.entities.PartyRoom.update(party.id, {
    last_play: JSON.stringify({ userId: player.user_id, name: player.name, count: cards.length, cards }),
    turn_user_id: nextAlive(players, player.user_id),
    phase: "turn",
    phase_ends_at: new Date(nowMs() + TURN_SECONDS * 1000).toISOString(),
    sync_tick: Number(party.sync_tick || 0) + 1,
    last_activity: iso(),
  });
  return { ok: true };
}

/** الشك: كشف آخر ورق، والخسران بيضغط زناد مسدسه. */
async function resolveChallenge(database, party, players, me) {
  const lastPlay = parse(party.last_play, null);
  if (!lastPlay) return { ok: false, error: "مفيش ورق على الطرابيزة تشك فيه." };
  if (lastPlay.userId === me.user_id) return { ok: false, error: "مينفعش تشك في ورقك." };

  const truthful = lastPlay.cards.every((card) => rankOf(card) === party.declared_rank);
  const loserId = truthful ? me.user_id : lastPlay.userId;
  const loser = players.find((player) => player.user_id === loserId);
  if (!loser) return { ok: false, error: "اللاعب مش موجود." };

  const trigger = Number(loser.trigger || 0) + 1;
  const liveAt = Number(loser.live_at || 1);
  const eliminated = trigger >= liveAt;
  await database.entities.PartyPlayer.update(loser.id, { trigger, alive: !eliminated });

  const remaining = players.filter((player) => (player.id === loser.id ? !eliminated : player.alive !== false));
  const finished = remaining.length <= 1;
  const winner = finished ? remaining[0] : null;

  const reveal = {
    cards: lastPlay.cards,
    truthful,
    declaredRank: party.declared_rank,
    challengerName: me.name,
    playerName: lastPlay.name,
    loserId,
    loserName: loser.name,
    eliminated,
    trigger,
    liveAt,
  };

  await database.entities.PartyRoom.update(party.id, {
    phase: "reveal",
    reveal: JSON.stringify(reveal),
    turn_user_id: "",
    phase_ends_at: new Date(nowMs() + REVEAL_SECONDS * 1000).toISOString(),
    ...(finished
      ? {
          status: "finished",
          winner_user_id: winner?.user_id || "",
          winner_name: winner?.name || "",
          finished_at: iso(),
        }
      : {}),
    sync_tick: Number(party.sync_tick || 0) + 1,
    last_activity: iso(),
  });

  return { ok: true, reveal };
}

/** لعب تلقائي عند انتهاء الوقت أو للمنافس الافتراضي. */
async function autoPlay(database, party, players, player) {
  const hand = parse(player.hand, []);
  if (!hand.length) {
    let deck = parse(party.deck, []);
    if (!Array.isArray(deck) || deck.length < HAND_SIZE) deck = shuffle(buildDeck());
    const fresh = deck.splice(0, HAND_SIZE);
    await database.entities.PartyPlayer.update(player.id, { hand: JSON.stringify(fresh) });
    await database.entities.PartyRoom.update(party.id, { deck: JSON.stringify(deck) });
    hand.push(...fresh);
  }
  const matching = hand.filter((card) => rankOf(card) === party.declared_rank);
  const cards = matching.length ? matching.slice(0, Math.min(2, matching.length)) : hand.slice(0, 1);
  return playCards(database, party, { ...player, hand: JSON.stringify(hand) }, players, cards);
}

async function botMove(database, party, players, bot) {
  const lastPlay = parse(party.last_play, null);
  if (lastPlay && lastPlay.userId !== bot.user_id && Math.random() < 0.3) {
    return resolveChallenge(database, party, players, bot);
  }
  return autoPlay(database, party, players, bot);
}

/* ---------------------------------- إنشاء ---------------------------------- */

export const createShak = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ nickname: z.string().max(24).optional() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const user = context.user;

    const mine = asList(await database.entities.PartyPlayer.filter({ user_id: user.id }));
    for (const row of mine) {
      const previous = await database.entities.PartyRoom.get(row.party_id).catch(() => null);
      if (!previous || previous.mode !== "shak") continue;
      if (previous.status === "playing") return { ok: false, error: "أنت في لعبة أشك جارية. كمّلها الأول." };
      if (previous.status === "waiting") {
        await database.entities.PartyPlayer.delete(row.id);
        await database.entities.PartyRoom.delete(previous.id).catch(() => null);
      }
    }

    const code = await freeCode(database);
    if (!code) return { ok: false, error: "تعذّر تجهيز كود. حاول تاني." };

    const name = cleanName(data.nickname, displayName(user, user.email || "لاعب"));
    const party = await database.entities.PartyRoom.create({
      code,
      mode: "shak",
      team_mode: "solo",
      status: "waiting",
      host_user_id: user.id,
      host_name: name,
      rounds: 0,
      round_index: 0,
      phase: "lobby",
      score_a: 0,
      score_b: 0,
      sync_tick: 1,
      last_activity: iso(),
    });

    await database.entities.PartyPlayer.create({
      party_id: party.id,
      user_id: user.id,
      name,
      avatar_url: user.avatar_url || "",
      team: "A",
      is_host: true,
      is_bot: false,
      alive: true,
      trigger: 0,
      live_at: 1 + Math.floor(Math.random() * 6),
      hand: "[]",
      joined_at: iso(),
      last_seen: iso(),
    });

    return { ok: true, partyId: party.id, code };
  });

export const joinShak = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ code: z.string().max(12), nickname: z.string().max(24).optional() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const user = context.user;
    const code = digits(data.code);
    if (code.length !== 6) return { ok: false, error: "كود اللعبة ٦ أرقام." };

    const found = asList(
      await database.entities.PartyRoom.filter({ code, mode: "shak", status: { $in: ["waiting", "playing"] } }),
    );
    const party = found[0];
    if (!party) return { ok: false, error: "مفيش لعبة أشك بالكود ده." };

    const players = await loadPlayers(database, party.id);
    if (players.some((player) => player.user_id === user.id)) return { ok: true, partyId: party.id };
    if (party.status !== "waiting") return { ok: false, error: "اللعبة بدأت بالفعل." };
    if (players.length >= MAX_PLAYERS) return { ok: false, error: "اللعبة كاملة (٤ لاعبين)." };

    await database.entities.PartyPlayer.create({
      party_id: party.id,
      user_id: user.id,
      name: cleanName(data.nickname, displayName(user, user.email || "لاعب")),
      avatar_url: user.avatar_url || "",
      team: "A",
      is_host: false,
      is_bot: false,
      alive: true,
      trigger: 0,
      live_at: 1 + Math.floor(Math.random() * 6),
      hand: "[]",
      joined_at: iso(),
      last_seen: iso(),
    });
    await database.entities.PartyRoom.update(party.id, { sync_tick: Number(party.sync_tick || 0) + 1 });

    return { ok: true, partyId: party.id };
  });

export const leaveShak = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party) return { ok: true };
    const players = await loadPlayers(database, party.id);
    const me = players.find((player) => player.user_id === context.user.id);
    if (!me) return { ok: true };

    await database.entities.PartyPlayer.delete(me.id);
    const rest = players.filter((player) => player.id !== me.id);
    const humans = rest.filter((player) => !player.is_bot);
    if (!humans.length) {
      await database.entities.PartyMessage.deleteMany({ party_id: party.id }).catch(() => null);
      await database.entities.PartyPlayer.deleteMany({ party_id: party.id }).catch(() => null);
      await database.entities.PartyRoom.delete(party.id).catch(() => null);
      return { ok: true };
    }
    if (me.is_host) {
      const nextHost = humans[0];
      await database.entities.PartyPlayer.update(nextHost.id, { is_host: true });
      await database.entities.PartyRoom.update(party.id, { host_user_id: nextHost.user_id, host_name: nextHost.name });
    }
    return { ok: true };
  });

export const addShakBots = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string(), count: z.number().int().min(1).max(3) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party) return { ok: false, error: "اللعبة غير موجودة." };
    if (party.status !== "waiting") return { ok: false, error: "اللعبة بدأت." };
    if (party.host_user_id !== context.user.id) return { ok: false, error: "المضيف وحده يضيف منافسين." };

    const players = await loadPlayers(database, party.id);
    const free = MAX_PLAYERS - players.length;
    if (free <= 0) return { ok: false, error: "اللعبة كاملة (٤ لاعبين)." };

    const used = players.filter((player) => player.is_bot).map((player) => player.name);
    const names = BOT_NAMES.filter((name) => !used.includes(name)).slice(0, Math.min(free, data.count));
    if (!names.length) return { ok: false, error: "مفيش أسماء منافسين فاضية." };

    await database.entities.PartyPlayer.bulkCreate(
      names.map((name) => ({
        party_id: party.id,
        user_id: `bot-${party.id}-${Math.random().toString(36).slice(2, 8)}`,
        name,
        team: "A",
        is_host: false,
        is_bot: true,
        alive: true,
        trigger: 0,
        live_at: 1 + Math.floor(Math.random() * 6),
        hand: "[]",
        joined_at: iso(),
        last_seen: iso(),
      })),
    );
    await database.entities.PartyRoom.update(party.id, { sync_tick: Number(party.sync_tick || 0) + 1 });
    return { ok: true };
  });

export const removeShakBots = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party) return { ok: false, error: "اللعبة غير موجودة." };
    if (party.host_user_id !== context.user.id) return { ok: false, error: "المضيف وحده يحذف المنافسين." };
    if (party.status !== "waiting") return { ok: false, error: "اللعبة بدأت." };
    await database.entities.PartyPlayer.deleteMany({ party_id: party.id, is_bot: true });
    await database.entities.PartyRoom.update(party.id, { sync_tick: Number(party.sync_tick || 0) + 1 });
    return { ok: true };
  });

export const startShak = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party) return { ok: false, error: "اللعبة غير موجودة." };
    if (party.host_user_id !== context.user.id) return { ok: false, error: "المضيف وحده يبدأ اللعبة." };
    if (party.status !== "waiting") return { ok: false, error: "اللعبة بدأت بالفعل." };

    const players = await loadPlayers(database, party.id);
    if (players.length < MIN_PLAYERS) return { ok: false, error: "محتاجين لاعبين على الأقل." };

    await database.entities.PartyPlayer.bulkUpdate(
      players.map((player) => ({
        id: player.id,
        alive: true,
        trigger: 0,
        live_at: 1 + Math.floor(Math.random() * 6),
        hand: "[]",
      })),
    );

    const fresh = await loadPlayers(database, party.id);
    await startRound(database, party, fresh, fresh[0].user_id);
    return { ok: true };
  });

/* ---------------------------------- اللعب ---------------------------------- */

export const playShakCards = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string(), cards: z.array(z.string()).min(1).max(3) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party || party.status !== "playing") return { ok: false, error: "اللعبة مش شغالة." };
    if (party.phase !== "turn") return { ok: false, error: "استنى الكشف يخلص." };

    const players = await loadPlayers(database, party.id);
    const me = players.find((player) => player.user_id === context.user.id);
    if (!me) return { ok: false, error: "أنت مش في اللعبة." };
    if (me.alive === false) return { ok: false, error: "أنت خارج اللعبة، بتتفرج بس." };
    if (party.turn_user_id !== me.user_id) return { ok: false, error: "مش دورك دلوقتي." };

    return playCards(database, party, me, players, data.cards);
  });

export const challengeShak = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party || party.status !== "playing") return { ok: false, error: "اللعبة مش شغالة." };
    if (party.phase !== "turn") return { ok: false, error: "استنى الكشف يخلص." };

    const players = await loadPlayers(database, party.id);
    const me = players.find((player) => player.user_id === context.user.id);
    if (!me) return { ok: false, error: "أنت مش في اللعبة." };
    if (me.alive === false) return { ok: false, error: "أنت خارج اللعبة، بتتفرج بس." };
    if (party.turn_user_id !== me.user_id) return { ok: false, error: "مش دورك دلوقتي." };

    return resolveChallenge(database, party, players, me);
  });

/* ---------------------------------- الحالة ---------------------------------- */

export const getShakState = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ partyId: z.string() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    let party = await database.entities.PartyRoom.get(data.partyId).catch(() => null);
    if (!party) return { ok: false, error: "اللعبة اتقفلت." };

    let players = await loadPlayers(database, party.id);
    const me = players.find((player) => player.user_id === context.user.id);
    if (!me) return { ok: false, error: "أنت مش في اللعبة دي." };

    const refresh = async () => {
      party = (await database.entities.PartyRoom.get(party.id).catch(() => party)) || party;
      players = await loadPlayers(database, party.id);
    };

    if (party.status === "playing") {
      const ends = party.phase_ends_at ? new Date(party.phase_ends_at).getTime() : 0;

      // خلص وقت الكشف → جولة جديدة
      if (party.phase === "reveal" && ends && nowMs() > ends) {
        const reveal = parse(party.reveal, null);
        const alive = players.filter((player) => player.alive !== false);
        if (alive.length > 1) {
          await startRound(database, party, players, nextAlive(players, reveal?.loserId || ""));
          await refresh();
        }
      }

      // دور المنافس الافتراضي
      if (party.status === "playing" && party.phase === "turn") {
        const current = players.find((player) => player.user_id === party.turn_user_id);
        if (current?.is_bot) {
          await botMove(database, party, players, current);
          await refresh();
        }
      }

      // انتهاء وقت الدور → لعب تلقائي
      if (party.status === "playing" && party.phase === "turn") {
        const limit = party.phase_ends_at ? new Date(party.phase_ends_at).getTime() : 0;
        if (limit && nowMs() > limit) {
          const current = players.find((player) => player.user_id === party.turn_user_id);
          if (current) {
            await autoPlay(database, party, players, current);
            await refresh();
          }
        }
      }
    }

    const mine = players.find((player) => player.user_id === context.user.id) || me;
    let hand = parse(mine.hand, []);

    // لو إيد اللاعب خلصت في دوره، نسحبه إيد جديدة
    if (
      party.status === "playing" &&
      party.phase === "turn" &&
      party.turn_user_id === mine.user_id &&
      mine.alive !== false &&
      !hand.length
    ) {
      let deck = parse(party.deck, []);
      if (!Array.isArray(deck) || deck.length < HAND_SIZE) deck = shuffle(buildDeck());
      hand = deck.splice(0, HAND_SIZE);
      await database.entities.PartyPlayer.update(mine.id, { hand: JSON.stringify(hand) });
      await database.entities.PartyRoom.update(party.id, { deck: JSON.stringify(deck) });
    }

    const lastPlay = parse(party.last_play, null);
    const reveal = parse(party.reveal, null);
    const isMyTurn = party.phase === "turn" && party.turn_user_id === mine.user_id && mine.alive !== false;

    return {
      ok: true,
      state: {
        party: {
          id: party.id,
          code: party.code,
          status: party.status,
          phase: party.phase,
          declaredRank: party.declared_rank || "",
          turnUserId: party.turn_user_id || "",
          phaseEndsAt: party.phase_ends_at || "",
          hostUserId: party.host_user_id,
          winnerName: party.winner_name || "",
          roundIndex: Number(party.round_index || 0),
        },
        me: {
          userId: mine.user_id,
          name: mine.name,
          alive: mine.alive !== false,
          hand,
          trigger: Number(mine.trigger || 0),
          liveAt: Number(mine.live_at || 1),
          isHost: !!mine.is_host,
        },
        players: players.map((player) => ({
          id: player.id,
          userId: player.user_id,
          name: player.name,
          alive: player.alive !== false,
          isBot: !!player.is_bot,
          isHost: !!player.is_host,
          isMe: player.user_id === context.user.id,
          isTurn: player.user_id === party.turn_user_id,
          handCount: parse(player.hand, []).length,
          trigger: Number(player.trigger || 0),
          liveAt: Number(player.live_at || 1),
        })),
        lastPlay: lastPlay
          ? { userId: lastPlay.userId, name: lastPlay.name, count: lastPlay.count }
          : null,
        reveal,
        canAct: isMyTurn,
        canChallenge: isMyTurn && !!lastPlay && lastPlay.userId !== mine.user_id,
        serverNow: iso(),
      },
    };
  });

/** نظرة سريعة على الغرفة قبل الانضمام. */
export const peekShak = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ code: z.string().max(12) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const code = digits(data.code);
    if (code.length !== 6) return { ok: false, error: "كود اللعبة ٦ أرقام." };
    const found = asList(
      await database.entities.PartyRoom.filter({ code, mode: "shak", status: { $in: ["waiting", "playing"] } }),
    );
    const party = found[0];
    if (!party) return { ok: false, error: "مفيش لعبة أشك بالكود ده." };
    const players = await loadPlayers(database, party.id);
    return {
      ok: true,
      partyId: party.id,
      status: party.status,
      hostName: party.host_name || "",
      playersCount: players.length,
    };
  });