// منطق أنماط اللعب الإضافية: «ممنوع تقولها» و«بدّل مكانك» و«المحكمة».
// ملف خادم فقط، يستقبل دوال المحرك الأساسي عبر كائن api لتفادي الاستيراد الدائري.
import { pickCourtCase, pickSideQuestion, pickSilentOptions, pickTabooWords, tabooBanned } from "@/lib/party-content";

const asList = (value) => (Array.isArray(value) ? value : value?.items ?? []);

export const EXTRA_MODES = ["taboo", "side", "court", "silent"];
export const isExtraMode = (mode) => EXTRA_MODES.includes(mode);

export const TABOO_POINTS = 10;
export const SIDE_POINTS = 5;
export const COURT_POINTS = 10;
export const SILENT_POINTS = 10;
export const SILENT_ACT_SECONDS = 60;

const T = { pick: 20, taboo: 45, act: 60, steal: 10, reveal: 9, side: 20, brief: 12, debate: 60, vote: 25 };

const BOT_ARGUMENTS = [
  "الدليل واضح ومحدش يقدر ينكره.",
  "القاعدة دي بتظلم الناس البسيطة.",
  "الحل الوسط هو اللي يرضي الطرفين.",
  "التجربة اليومية بتقول العكس تماماً.",
  "لو الكلام ده صح، يبقى كلنا غلط.",
  "أنا عندي شاهد على اللي بقوله.",
];

/** أدوار الأنماط الجديدة عند بدء المباراة. */
export function buildExtraTurns(party, rounds, difficultyForRound, pack = []) {
  if (party.mode === "taboo" || party.mode === "silent") {
    const contentSet = party.content_set === "arab" ? "arab" : "egyptian";
    const turns = [];
    let seq = 0;
    for (let round = 1; round <= rounds; round += 1) {
      for (const team of ["A", "B"]) {
        seq += 1;
        // خيارات الدور من مخزون المحتوى الجديد، ومعاها الكلمات الممنوعة أو التصنيف
        // الخاص بكل خيار حتى تظهر صح في الشاشة.
        const fresh = pack.splice(0, 3);
        const meta = {};
        const words = [];
        fresh.forEach((item) => {
          const label = item?.word || item?.label;
          if (!label) return;
          words.push(label);
          meta[label] = party.mode === "taboo" ? item.banned || [] : item.category || "";
        });
        const options = words.length === 3 ? words : party.mode === "silent" ? pickSilentOptions(3, contentSet) : pickTabooWords(3);
        turns.push({
          party_id: party.id,
          seq,
          round_index: round,
          mode: party.mode,
          team,
          phase: "pending",
          word: "",
          word_options: options,
          option_meta: words.length === 3 ? JSON.stringify(meta) : "",
          banned_words: [],
          resolved: false,
          started_at: "",
          ends_at: "",
        });
      }
    }
    return turns;
  }

  const turns = [];
  const used = [];
  for (let round = 1; round <= rounds; round += 1) {
    const fresh = pack.shift();
    if (party.mode === "side") {
      const question =
        fresh?.question && (fresh.options || []).length >= 2 ? { question: fresh.question, options: fresh.options } : pickSideQuestion(used);
      if (question.id) used.push(question.id);
      turns.push({
        party_id: party.id,
        seq: round,
        round_index: round,
        mode: "side",
        team: "all",
        phase: "pending",
        question: question.question,
        options: question.options,
        resolved: false,
      });
    } else {
      const item = fresh?.claim ? { claim: fresh.claim, detail: fresh.detail || fresh.claim } : pickCourtCase(used);
      if (item.id) used.push(item.id);
      turns.push({
        party_id: party.id,
        seq: round,
        round_index: round,
        mode: "court",
        team: "all",
        phase: "pending",
        question: item.claim,
        detail: item.detail,
        options: ["A", "B"],
        resolved: false,
      });
    }
  }
  return turns;
}

/** بدء دور من الأنماط الجديدة: اختيار كلمة، أو فتح الجولة الجماعية. */
export async function startExtraTurn(database, party, turn, players, api) {
  const now = api.nowMs();

  if (turn.mode === "taboo" || turn.mode === "silent") {
    const describer = api.pickDrawer(players, turn.team);
    const endsAt = new Date(now + T.pick * 1000).toISOString();
    const updated = await database.entities.PartyTurn.update(turn.id, {
      phase: "pick",
      started_at: api.iso(),
      ends_at: endsAt,
      resolved: false,
      winner_team: "",
      answered_by_user_id: "",
      answered_by_name: "",
      points: 0,
      steal_team: "",
      word: "",
      banned_words: [],
      drawing: "",
      drawer_user_id: describer?.user_id || "",
      drawer_name: describer?.name || "",
    });
    await api.bumpRoom(database, party, {
      status: "playing",
      current_turn_id: turn.id,
      round_index: turn.round_index,
      phase: "pick",
      phase_ends_at: endsAt,
      total_turns: Number(party.total_turns || 0),
    });
    return updated;
  }

  const phase = turn.mode === "side" ? "choosing" : "brief";
  const seconds = turn.mode === "side" ? T.side : T.brief;
  const endsAt = new Date(now + seconds * 1000).toISOString();
  const updated = await database.entities.PartyTurn.update(turn.id, {
    phase,
    started_at: api.iso(),
    ends_at: endsAt,
    resolved: false,
    winner_team: "",
    points: 0,
  });
  await api.bumpRoom(database, party, {
    status: "playing",
    current_turn_id: turn.id,
    round_index: turn.round_index,
    phase,
    phase_ends_at: endsAt,
  });
  return updated;
}

/** «بدّل مكانك»: الأقلية بتاخد النقاط، والتعادل بدون نقاط. */
async function resolveSide(database, party, turn, api) {
  const guesses = asList(await database.entities.PartyGuess.filter({ turn_id: turn.id }));
  const picks = guesses.filter((guess) => guess.kind === "pick");
  const options = turn.options || [];
  const counts = options.map((option) => picks.filter((pick) => pick.value === option).length);
  const tie = counts.every((count) => count === counts[0]);
  const minCount = Math.min(...counts);
  // لو محدش اختار الجهة الأقل أصلاً، مفيش نقاط لأي حد.
  const minority = tie || minCount === 0 ? "" : options[counts.indexOf(minCount)];

  const gained = { A: 0, B: 0 };
  if (minority) {
    for (const pick of picks) {
      if (pick.value !== minority) continue;
      if (pick.team === "A" || pick.team === "B") gained[pick.team] += SIDE_POINTS;
    }
  }

  const scoreA = Number(party.score_a || 0) + gained.A;
  const scoreB = Number(party.score_b || 0) + gained.B;
  const winner = gained.A === gained.B ? "" : gained.A > gained.B ? "A" : "B";
  const endsAt = new Date(api.nowMs() + T.reveal * 1000).toISOString();

  const updated = await database.entities.PartyTurn.update(turn.id, {
    phase: "reveal",
    resolved: true,
    winner_team: winner,
    points: Math.max(gained.A, gained.B),
    ends_at: endsAt,
    score_a_after: scoreA,
    score_b_after: scoreB,
  });
  await api.bumpRoom(database, party, { score_a: scoreA, score_b: scoreB, phase: "reveal", phase_ends_at: endsAt });
  return { party: { ...party, score_a: scoreA, score_b: scoreB, phase: "reveal" }, turn: updated };
}

/** «المحكمة»: كل لاعب يصوّت للفريق المنافس، والأغلبية تكسب. */
async function resolveCourt(database, party, turn, api) {
  const guesses = asList(await database.entities.PartyGuess.filter({ turn_id: turn.id }));
  const votes = guesses.filter((guess) => guess.kind === "vote");
  const countA = votes.filter((vote) => vote.value === "A").length;
  const countB = votes.filter((vote) => vote.value === "B").length;
  const winner = countA === countB ? "" : countA > countB ? "A" : "B";
  const points = winner ? COURT_POINTS : 0;
  const scoreA = Number(party.score_a || 0) + (winner === "A" ? points : 0);
  const scoreB = Number(party.score_b || 0) + (winner === "B" ? points : 0);
  const endsAt = new Date(api.nowMs() + T.reveal * 1000).toISOString();

  const updated = await database.entities.PartyTurn.update(turn.id, {
    phase: "reveal",
    resolved: true,
    winner_team: winner,
    points,
    ends_at: endsAt,
    score_a_after: scoreA,
    score_b_after: scoreB,
  });
  await api.bumpRoom(database, party, { score_a: scoreA, score_b: scoreB, phase: "reveal", phase_ends_at: endsAt });
  return { party: { ...party, score_a: scoreA, score_b: scoreB, phase: "reveal" }, turn: updated };
}

/** انتقال المرحلة عند انتهاء وقتها. */
export async function advanceExtraPhase(database, party, turn, players, api) {
  const ends = turn.ends_at ? new Date(turn.ends_at).getTime() : 0;
  if (!ends || api.nowMs() < ends) return null;
  const soon = (seconds) => new Date(api.nowMs() + seconds * 1000).toISOString();

  if (turn.mode === "taboo" || turn.mode === "silent") {
    const actPhase = turn.mode === "taboo" ? "describe" : "act";
    const actSeconds = turn.mode === "taboo" ? T.taboo : T.act;
    if (turn.phase === "pick") {
      const options = turn.word_options || [];
      const word = options[Math.floor(Math.random() * options.length)] || "شمس";
      const updated = await api.setTurnPhase(database, party, turn, {
        word,
        banned_words: turn.mode === "taboo" ? tabooBanned(word) : [],
        phase: actPhase,
        ends_at: soon(actSeconds),
      });
      return { party: { ...party, phase: actPhase }, turn: updated };
    }
    if (turn.phase === actPhase) {
      const updated = await api.setTurnPhase(database, party, turn, {
        phase: "steal",
        steal_team: turn.team === "A" ? "B" : "A",
        ends_at: soon(T.steal),
      });
      return { party: { ...party, phase: "steal" }, turn: updated };
    }
    if (turn.phase === "steal") {
      const updated = await api.setTurnPhase(database, party, turn, {
        phase: "reveal",
        resolved: true,
        ends_at: soon(T.reveal),
      });
      return { party: { ...party, phase: "reveal" }, turn: updated };
    }
    return null;
  }

  if (turn.mode === "side") {
    if (turn.phase === "choosing") return resolveSide(database, party, turn, api);
    return null;
  }

  if (turn.phase === "brief") {
    const updated = await api.setTurnPhase(database, party, turn, { phase: "debate", ends_at: soon(T.debate) });
    return { party: { ...party, phase: "debate" }, turn: updated };
  }
  if (turn.phase === "debate") {
    const updated = await api.setTurnPhase(database, party, turn, { phase: "voting", ends_at: soon(T.vote) });
    return { party: { ...party, phase: "voting" }, turn: updated };
  }
  if (turn.phase === "voting") return resolveCourt(database, party, turn, api);
  return null;
}

/** إغلاق مبكر لما كل اللاعبين يشاركوا قبل نهاية الوقت. */
export async function maybeResolveExtra(database, party, turn, players, api) {
  if (!turn || !isExtraMode(turn.mode)) return null;
  const guesses = asList(await database.entities.PartyGuess.filter({ turn_id: turn.id }));

  if (turn.mode === "side" && turn.phase === "choosing") {
    const picks = guesses.filter((guess) => guess.kind === "pick");
    if (picks.length < players.length) return null;
    return resolveSide(database, party, turn, api);
  }
  if (turn.mode === "court" && turn.phase === "voting") {
    const votes = guesses.filter((guess) => guess.kind === "vote");
    if (votes.length < players.length) return null;
    return resolveCourt(database, party, turn, api);
  }
  return null;
}

/** المنافسون الافتراضيون في الأنماط الجديدة. */
export async function runExtraBots(database, party, players, turn, api) {
  const bots = players.filter((player) => player.is_bot);
  if (!bots.length || !turn) return false;
  const elapsed = api.nowMs() - new Date(turn.started_at || 0).getTime();
  const guesses = asList(await database.entities.PartyGuess.filter({ turn_id: turn.id }));
  const has = (kind, userId) => guesses.some((guess) => guess.kind === kind && guess.user_id === userId);

  if (turn.mode === "taboo" || turn.mode === "silent") {
    const actPhase = turn.mode === "taboo" ? "describe" : "act";
    const actSeconds = turn.mode === "taboo" ? T.taboo : T.act;
    const botDrawer = bots.find((bot) => bot.user_id === turn.drawer_user_id);
    if (turn.phase === "pick" && botDrawer && elapsed > 2000) {
      const word = (turn.word_options || [])[0];
      if (word) {
        await api.setTurnPhase(database, party, turn, {
          word,
          banned_words: turn.mode === "taboo" ? tabooBanned(word) : [],
          phase: actPhase,
          ends_at: new Date(api.nowMs() + actSeconds * 1000).toISOString(),
        });
        return true;
      }
    }
    const guessTeam = turn.phase === actPhase ? turn.team : turn.phase === "steal" ? turn.steal_team : "";
    if (!guessTeam || !turn.word || elapsed < 9000) return false;
    const bot = bots.find((player) => player.team === guessTeam && !has("guess", player.user_id));
    if (!bot) return false;
    const right = Math.random() < 0.35;
    const value = right
      ? turn.word
      : turn.mode === "taboo"
        ? pickTabooWords(1)[0]
        : pickSilentOptions(1, party.content_set === "arab" ? "arab" : "egyptian")[0];
    await database.entities.PartyGuess.create({
      party_id: party.id,
      turn_id: turn.id,
      round_index: turn.round_index,
      user_id: bot.user_id,
      name: bot.name,
      team: bot.team,
      kind: "guess",
      value,
      is_correct: right,
      verdict: "auto",
      points: 0,
    });
    if (right) await api.resolveWordTurn(database, party, turn, bot, bot.team);
    return true;
  }

  if (turn.mode === "side" && turn.phase === "choosing" && elapsed > 4000) {
    const bot = bots.find((player) => !has("pick", player.user_id));
    if (!bot) return false;
    const options = turn.options || [];
    await database.entities.PartyGuess.create({
      party_id: party.id,
      turn_id: turn.id,
      round_index: turn.round_index,
      user_id: bot.user_id,
      name: bot.name,
      team: bot.team,
      kind: "pick",
      value: options[Math.floor(Math.random() * options.length)] || "",
      is_correct: true,
      verdict: "auto",
      points: 0,
    });
    return true;
  }

  if (turn.mode === "court") {
    if (turn.phase === "debate" && elapsed > 8000) {
      const bot = bots.find((player) => !has("argument", player.user_id));
      if (!bot) return false;
      await database.entities.PartyGuess.create({
        party_id: party.id,
        turn_id: turn.id,
        round_index: turn.round_index,
        user_id: bot.user_id,
        name: bot.name,
        team: bot.team,
        kind: "argument",
        value: BOT_ARGUMENTS[Math.floor(Math.random() * BOT_ARGUMENTS.length)],
        is_correct: true,
        verdict: "auto",
        points: 0,
      });
      return true;
    }
    if (turn.phase === "voting" && elapsed > 5000) {
      const bot = bots.find((player) => !has("vote", player.user_id));
      if (!bot) return false;
      await database.entities.PartyGuess.create({
        party_id: party.id,
        turn_id: turn.id,
        round_index: turn.round_index,
        user_id: bot.user_id,
        name: bot.name,
        team: bot.team,
        kind: "vote",
        value: bot.team === "A" ? "B" : "A",
        is_correct: true,
        verdict: "auto",
        points: 0,
      });
      return true;
    }
  }

  return false;
}