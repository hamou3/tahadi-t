import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { supabaseMiddleware, requireSupabaseUser } from "@/lib/supabase-middleware";
import { createSupabaseAdminClient } from "@/lib/supabase-admin.server";
import { getSupabaseRoomAccess, getVerifiedSupabaseActor } from "@/lib/supabase-game-authorization.server";

const requireSupabaseSession = [supabaseMiddleware, requireSupabaseUser];

/**
 * Returns the authenticated member's lobby snapshot.
 *
 * This is intentionally read-only and returns an explicit public projection:
 * secret roles, bot plans/answers, sabotage state, and challenge solutions are
 * never selected or serialized. The legacy Base44 game functions remain active
 * until the Supabase auth provider and all lobby callers are migrated together.
 */
export const getSupabaseRoomLobby = createServerFn({ method: "POST" })
  .middleware(requireSupabaseSession)
  .validator(z.object({
    roomId: z.string().trim().min(1).max(128),
  }))
  .handler(async ({ data, context }) => {
    const { room } = await getSupabaseRoomAccess(context, data.roomId);
    const client = createSupabaseAdminClient();

    const { data: players, error: playersError } = await client
      .from("room_players")
      .select("id,user_id,name,avatar_url,team,slot,is_host,is_captain,is_referee,is_bot,bot_level,bot_avatar,bot_style,last_seen,joined_at")
      .eq("room_id", room.id)
      .order("joined_at", { ascending: true });

    if (playersError) throw playersError;

    const now = Date.now();
    const publicPlayers = (players || []).map((player) => ({
      id: player.id,
      userId: player.user_id,
      name: player.name || "لاعب",
      avatarUrl: player.avatar_url || "",
      team: player.team || "none",
      slot: Number(player.slot || 0),
      isHost: !!player.is_host,
      isCaptain: !!player.is_captain,
      isReferee: !!player.is_referee,
      isBot: !!player.is_bot,
      botLevel: player.bot_level || "",
      botAvatar: player.bot_avatar || "",
      botStyle: player.bot_style || "",
      isMe: player.user_id === context.user.id,
      online: !!player.is_bot || player.user_id === context.user.id ||
        (!!player.last_seen && now - new Date(player.last_seen).getTime() < 15000),
      joinedAt: player.joined_at || null,
    }));
    const referee = (players || []).find((player) => player.is_referee);
    const teamA = (players || []).filter((player) =>
      player.team === "A" && !player.is_bot && !player.is_referee
    ).sort((a, b) => new Date(a.joined_at || 0).getTime() - new Date(b.joined_at || 0).getTime());
    const teamB = (players || []).filter((player) =>
      player.team === "B" && !player.is_bot && !player.is_referee
    ).sort((a, b) => new Date(a.joined_at || 0).getTime() - new Date(b.joined_at || 0).getTime());

    return {
      ok: true,
      room: {
        id: room.id,
        code: room.code,
        status: room.status,
        teamSize: Number(room.team_size || 2),
        rounds: Number(room.rounds || 5),
        playersCount: Number(room.players_count || 0),
        currentRound: Number(room.current_round || 0),
        totalRounds: Number(room.total_rounds || 0),
        timerMode: room.timer_mode === "open" ? "open" : "timed",
        powersEnabled: !!room.powers_enabled,
        allowedPowers: Array.isArray(room.allowed_powers) ? room.allowed_powers : [],
        saboteurEnabled: !!room.saboteur_enabled,
        refereeEnabled: !!room.referee_enabled,
        refereeName: referee?.name || "",
        teamNames: {
          A: String(room.team_a_name || "").trim() || "الفريق البنفسجي",
          B: String(room.team_b_name || "").trim() || "الفريق الأزرق",
        },
        teamSquads: { A: room.team_a_squad_id || "", B: room.team_b_squad_id || "" },
        namingTeam: room.status === "waiting"
          ? !room.team_a_squad_id && teamA[0]?.user_id === context.user.id
            ? "A"
            : !room.team_b_squad_id && teamB[0]?.user_id === context.user.id
              ? "B"
              : ""
          : "",
        syncTick: Number(room.sync_tick || 0),
        lastActivity: room.last_activity || null,
        finishedAt: room.finished_at || null,
      },
      players: publicPlayers,
    };

  });



/**
 * Supabase-native room state reader. Private records are fetched only after
 * verified membership and projected according to the member's assigned role.
 * It is read-only apart from this member's presence heartbeat.
 */
export const getSupabaseRoomState = createServerFn({ method: "POST" })
  .middleware(requireSupabaseSession)
  .validator(z.object({ roomId: z.string().trim().min(1).max(128) }))
  .handler(async ({ data, context }) => {
    const { actor, room, player: me } = await getSupabaseRoomAccess(context, data.roomId);
    const client = createSupabaseAdminClient();
    const results = await Promise.all([
      client.from("room_players").select("id,user_id,name,avatar_url,team,slot,is_host,is_captain,is_referee,is_saboteur,is_bot,bot_level,bot_avatar,bot_style,piece_hidden_until,last_seen,joined_at").eq("room_id", room.id).order("joined_at", { ascending: true }),
      client.from("submissions").select("id,round_index,team,user_id,player_name,challenge_id,answer,is_correct,elapsed_sec,penalty_sec,created_date").eq("room_id", room.id),
      client.from("power_uses").select("id,round_index,team,power,effect").eq("room_id", room.id),
      client.from("match_results").select("id,team,team_label,player_names,total_time_sec,correct_count,wrong_count,penalty_sec,is_winner").eq("room_id", room.id),
      client.from("match_events").select("id,round_index,kind,message,actor_user_id,actor_name,team,created_date").eq("room_id", room.id).order("created_date", { ascending: false }).limit(40),
    ]);
    for (const result of results) if (result.error) throw result.error;
    const players = results[0].data || [];
    const submissions = results[1].data || [];
    const powerRows = results[2].data || [];
    const stored = results[3].data || [];
    const events = results[4].data || [];
    const now = Date.now();
    if (now - new Date(me.last_seen || 0).getTime() > 10000) {
      const { error } = await client.from("room_players").update({ last_seen: new Date(now).toISOString() }).eq("id", me.id);
      if (error) throw error;
    }
    const teamLabel = (team) => String((team === "A" ? room.team_a_name : room.team_b_name) || "").trim() ||
      (team === "A" ? "الفريق البنفسجي" : "الفريق الأزرق");
    const ordered = [...players].sort((a, b) => {
      const order = { A: 0, B: 1, none: 2 };
      return (order[a.team] ?? 2) - (order[b.team] ?? 2) || new Date(a.joined_at || 0) - new Date(b.joined_at || 0);
    });
    const state = {
      room: {
        id: room.id, code: room.code, status: room.status, teamSize: Number(room.team_size || 2),
        rounds: Number(room.rounds || 5), currentRound: Number(room.current_round || 0),
        totalRounds: Number(room.total_rounds || 0), roundStartedAt: room.round_started_at || "",
        roundDurationSec: Number(room.round_duration_sec || 0), timerMode: room.timer_mode === "open" ? "open" : "timed",
        powersEnabled: !!room.powers_enabled, saboteurEnabled: !!room.saboteur_enabled,
        refereeEnabled: !!room.referee_enabled, refereeName: players.find((p) => p.is_referee)?.name || "",
        teamNames: { A: teamLabel("A"), B: teamLabel("B") },
        teamSquads: { A: room.team_a_squad_id || "", B: room.team_b_squad_id || "" },
        namingTeam: "", syncTick: Number(room.sync_tick || 0),
      },
      me: {
        playerId: me.id, userId: actor.id, name: me.name || "لاعب", team: me.team || "none",
        slot: Number(me.slot || 0), isHost: !!me.is_host, isCaptain: !!me.is_captain, isReferee: !!me.is_referee,
      },
      players: ordered.map((p) => ({
        id: p.id, name: p.name || "لاعب", team: p.team || "none", slot: Number(p.slot || 0),
        isHost: !!p.is_host, isCaptain: !!p.is_captain, isMe: p.user_id === actor.id,
        isReferee: !!p.is_referee, isBot: !!p.is_bot, avatarUrl: p.avatar_url || "",
        botLevel: p.bot_level || "", botAvatar: p.bot_avatar || "", botStyle: p.bot_style || "",
        online: !!p.is_bot || p.user_id === actor.id || (!!p.last_seen && now - new Date(p.last_seen).getTime() < 15000),
      })),
      round: null, team: null, opponent: null, results: null, bots: [],
      powers: { enabled: !!room.powers_enabled, allowed: [], used: [], roundUsed: "" },
      saboteur: { enabled: false, isMe: false, used: 0, canSabotage: false, teammates: [] },
      serverNow: new Date(now).toISOString(),
    };
    if (room.status === "waiting") {
      if (me.team === "A" || me.team === "B") {
        const squadId = me.team === "A" ? room.team_a_squad_id : room.team_b_squad_id;
        const first = ordered.filter((p) => p.team === me.team && !p.is_bot && !p.is_referee)[0];
        if (!squadId && first?.id === me.id) state.room.namingTeam = me.team;
      }
      return { ok: true, state };
    }

    const roundIndex = Number(room.current_round || 0);
    const challengeId = Array.isArray(room.challenge_ids) ? room.challenge_ids[roundIndex] : null;
    let challenge = null;
    let solution = null;
    if (room.status === "playing" && challengeId) {
      const { data, error } = await client.from("challenges").select("*").eq("id", challengeId).maybeSingle();
      if (error) throw error;
      challenge = data;
      if (challenge) {
        const response = await client.from("challenge_solutions").select("answer,pieces,note").eq("challenge_id", challenge.id).limit(1).maybeSingle();
        if (response.error) throw response.error;
        solution = response.data;
      }
    }

    if (room.status === "playing" && me.is_referee) {
      const currentSubs = submissions.filter((s) => Number(s.round_index) === roundIndex);
      const duration = Number(room.round_duration_sec || challenge?.duration_sec || 60);
      state.referee = {
        isReferee: true,
        round: challenge ? {
          index: roundIndex, total: Number(room.total_rounds || 0), title: challenge.title, type: challenge.type,
          prompt: challenge.prompt, pieceType: challenge.piece_type || "text",
          pieces: (solution?.pieces || []).map((value, index) => ({ slot: index + 1, text: value })),
          answer: solution?.answer || "", note: solution?.note || "",
          timerMode: room.timer_mode === "open" ? "open" : "timed", durationSec: duration,
          endsAt: new Date(new Date(room.round_started_at).getTime() + duration * 1000).toISOString(),
          penaltySec: Number(challenge.penalty_sec ?? 15), maxAttempts: Math.max(1, Number(challenge.max_attempts || 2)),
        } : null,
        teams: ["A", "B"].map((team) => {
          const members = ordered.filter((p) => p.team === team);
          const subs = currentSubs.filter((s) => s.team === team);
          const solved = subs.find((s) => s.is_correct);
          return {
            team, label: teamLabel(team),
            players: members.map((p) => ({ id: p.id, name: p.name, slot: Number(p.slot || 0), isCaptain: !!p.is_captain, isBot: !!p.is_bot })),
            solved: !!solved, solveTime: solved ? Number(solved.elapsed_sec || 0) : null,
            wrong: subs.filter((s) => !s.is_correct).length,
            penalty: subs.reduce((sum, s) => sum + Number(s.penalty_sec || 0), 0),
            correctCount: new Set(submissions.filter((s) => s.team === team && s.is_correct).map((s) => s.round_index)).size,
          };
        }),
        submissions: [...currentSubs].sort((a, b) => new Date(a.created_date || 0) - new Date(b.created_date || 0)).map((s) => ({
          id: s.id, team: s.team, teamLabel: teamLabel(s.team), playerName: s.player_name || "لاعب",
          answer: s.answer || "", correct: !!s.is_correct, elapsed: Number(s.elapsed_sec || 0),
        })),
        events: [...events].reverse().map((e) => ({
          id: e.id, roundIndex: e.round_index, kind: e.kind, message: e.message,
          actorUserId: e.actor_user_id, actorName: e.actor_name, team: e.team, createdAt: e.created_date,
        })),
      };
      return { ok: true, state };
    }

    const opponentTeam = me.team === "A" ? "B" : "A";
    const ownSubs = submissions.filter((s) => s.team === me.team);
    const currentOwnSubs = ownSubs.filter((s) => Number(s.round_index) === roundIndex);
    const opponentSubs = submissions.filter((s) => s.team === opponentTeam && Number(s.round_index) === roundIndex);
    if (room.status === "playing") {
      const duration = Number(room.round_duration_sec || challenge?.duration_sec || 60);
      const ownPowers = room.powers_enabled ? powerRows.filter((p) => p.team === me.team) : [];
      const currentPowers = ownPowers.filter((p) => Number(p.round_index) === roundIndex);
      const baseAttempts = Math.max(1, Number(challenge?.max_attempts || 2));
      const maxAttempts = baseAttempts + (currentPowers.some((p) => p.power === "attempt") ? 1 : 0);
      const hint = currentPowers.find((p) => p.power === "hint");
      const reveal = currentPowers.find((p) => p.power === "reveal");
      const teammates = players.filter((p) => p.team === me.team);
      const soloTeam = teammates.length < Number(room.team_size || 2);
      const slots = soloTeam
        ? Array.from({ length: Math.max(1, Number(challenge?.players_max || room.team_size || 2)) }, (_, i) => i + 1)
        : [Number(me.slot || 1)];
      const pieces = slots.map((slot) => solution?.pieces?.[slot - 1] || "").filter(Boolean);
      const answer = String(solution?.answer || "").trim().toLowerCase()
        .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
        .replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
        .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
        .replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
      const hintText = hint?.effect || (solution?.note
        ? String(solution.note).trim().slice(0, 200)
        : answer ? "الإجابة تتكوّن من " + answer.length + " حرفاً." : "");
      const revealText = reveal?.effect || (answer
        ? "الإجابة تبدأ بـ «" + Array.from(answer)[0] + "» وعدد أحرفها " + answer.length + "."
        : "");
      state.round = challenge ? {
        index: roundIndex, total: Number(room.total_rounds || 0), title: challenge.title,
        type: challenge.type, prompt: challenge.prompt, pieceType: challenge.piece_type || "text",
        piece: pieces[0] || "", pieces, soloTeam, revealSeconds: Number(challenge.reveal_seconds || 0),
        durationSec: duration, penaltySec: Number(challenge.penalty_sec ?? 15),
        answerType: challenge.answer_type || "text",
        endsAt: new Date(new Date(room.round_started_at).getTime() + duration * 1000).toISOString(),
        timerMode: room.timer_mode === "open" ? "open" : "timed", canEndRound: !!me.is_host,
        responderName: "", canAnswer: true, maxAttempts, baseAttempts,
        attemptsLeft: Math.max(0, maxAttempts - currentOwnSubs.filter((s) => !s.is_correct).length),
        hint: hintText, hiddenInfo: revealText, pieceHiddenUntil: me.piece_hidden_until || "",
      } : null;
      state.powers = {
        enabled: !!room.powers_enabled, allowed: Array.isArray(room.allowed_powers) ? room.allowed_powers : [],
        used: ownPowers.map((p) => p.power), roundUsed: currentPowers[0]?.power || "",
      };
      let ownSabotages = [];
      if (room.saboteur_enabled) {
        const response = await client.from("sabotages").select("id,round_index").eq("room_id", room.id).eq("actor_user_id", actor.id);
        if (response.error) throw response.error;
        ownSabotages = response.data || [];
      }
      const sabotagedThisRound = ownSabotages.some((s) => Number(s.round_index) === roundIndex);
      state.saboteur = {
        enabled: !!room.saboteur_enabled && !!room.saboteur_user_id,
        isMe: me.is_saboteur === true, used: ownSabotages.length,
        canSabotage: me.is_saboteur === true && !room.saboteur_revealed && !sabotagedThisRound && ownSabotages.length < 3,
        teammates: players.filter((p) => p.team === me.team && p.user_id !== actor.id && !p.is_bot).map((p) => ({ id: p.id, name: p.name })),
      };
      state.team = {
        team: me.team, label: teamLabel(me.team), solved: currentOwnSubs.some((s) => s.is_correct),
        attempts: currentOwnSubs.length, roundPenalty: currentOwnSubs.reduce((sum, s) => sum + Number(s.penalty_sec || 0), 0),
        correctCount: new Set(ownSubs.filter((s) => s.is_correct).map((s) => s.round_index)).size,
        wrongCount: ownSubs.filter((s) => !s.is_correct).length,
      };
      state.opponent = {
        team: opponentTeam, label: teamLabel(opponentTeam), solved: opponentSubs.some((s) => s.is_correct),
        correctCount: new Set(submissions.filter((s) => s.team === opponentTeam && s.is_correct).map((s) => s.round_index)).size,
      };
      state.bots = players.filter((p) => p.is_bot).map((bot) => {
        const submission = submissions.find((s) => s.user_id === bot.user_id && Number(s.round_index) === roundIndex);
        return {
          id: bot.id, name: bot.name, team: bot.team, level: bot.bot_level || "medium",
          avatar: bot.bot_avatar || "", style: bot.bot_style || "",
          status: submission ? "answered" : "thinking", correct: submission ? !!submission.is_correct : null,
          answer: submission && submission.team === me.team ? submission.answer : "",
        };
      });
    }

    if (room.status === "finished") {
      const playerStats = players.filter((p) => !p.is_referee).map((p) => {
        const mine = submissions.filter((s) => s.user_id === p.user_id);
        const correct = mine.filter((s) => s.is_correct);
        const record = stored.find((r) => r.team === p.team);
        return {
          name: p.name, team: p.team, teamLabel: teamLabel(p.team), correct: correct.length,
          wrong: mine.filter((s) => !s.is_correct).length,
          time: Math.round(correct.reduce((sum, s) => sum + Number(s.elapsed_sec || 0), 0)),
          isBot: !!p.is_bot, level: p.bot_level || "", avatar: p.bot_avatar || "",
          style: p.bot_style || "", win: record?.is_winner === true,
        };
      }).sort((a, b) => b.correct - a.correct || a.time - b.time);
      const challengeIds = Array.isArray(room.challenge_ids) ? room.challenge_ids : [];
      const challengeResponse = challengeIds.length
        ? await client.from("challenges").select("id,title").in("id", challengeIds)
        : { data: [], error: null };
      if (challengeResponse.error) throw challengeResponse.error;
      state.results = {
        teams: ["A", "B"].map((team) => {
          const record = stored.find((r) => r.team === team);
          return {
            team, label: teamLabel(team), totalTime: Number(record?.total_time_sec ?? 0),
            correct: Number(record?.correct_count ?? 0), wrong: Number(record?.wrong_count ?? 0),
            penalty: Number(record?.penalty_sec ?? 0), isWinner: !!record?.is_winner,
            playerNames: record?.player_names || "",
          };
        }),
        players: playerStats, bots: playerStats.filter((p) => p.isBot),
        winner: stored.find((r) => r.is_winner)?.team ?? null,
        rounds: Number(room.total_rounds || 0),
        roundsDetail: challengeIds.map((id, index) => {
          const subs = submissions.filter((s) => Number(s.round_index) === index);
          const title = challengeResponse.data?.find((c) => c.id === id)?.title || "";
          return {
            index, title,
            teams: ["A", "B"].map((team) => {
              const teamSubs = subs.filter((s) => s.team === team);
              const solved = teamSubs.find((s) => s.is_correct);
              return {
                team, solved: !!solved, time: solved ? Number(solved.elapsed_sec || 0) : null,
                wrong: teamSubs.filter((s) => !s.is_correct).length,
                penalty: teamSubs.reduce((sum, s) => sum + Number(s.penalty_sec || 0), 0),
              };
            }),
          };
        }),
        refereeName: players.find((p) => p.is_referee)?.name || "",
      };
      if (room.saboteur_enabled) {
        const response = await client.from("saboteur_votes").select("voter_user_id,target_user_id").eq("room_id", room.id);
        if (response.error) throw response.error;
        const humans = players.filter((p) => !p.is_bot && !p.is_referee);
        const saboteur = players.find((p) => p.user_id === room.saboteur_user_id);
        const counts = new Map();
        for (const vote of response.data || []) counts.set(vote.target_user_id, (counts.get(vote.target_user_id) || 0) + 1);
        state.saboteur = {
          enabled: !!room.saboteur_user_id, isMe: actor.id === room.saboteur_user_id,
          revealed: !!room.saboteur_revealed, caught: !!room.saboteur_caught,
          myVote: response.data?.find((v) => v.voter_user_id === actor.id)?.target_user_id || "",
          votesCount: response.data?.length || 0, votersTotal: humans.length,
          saboteurName: room.saboteur_revealed ? saboteur?.name || "" : "",
          candidates: humans.map((p) => ({
            userId: p.user_id, name: p.name, team: p.team, votes: counts.get(p.user_id) || 0,
            isSaboteur: !!room.saboteur_revealed && p.user_id === room.saboteur_user_id,
          })),
        };
      }
    }
    return { ok: true, state };
  });



async function touchSupabaseRoom(client, room) {
  const { error } = await client.from("rooms").update({
    sync_tick: Number(room.sync_tick || 0) + 1,
    last_activity: new Date().toISOString(),
  }).eq("id", room.id);
  if (error) throw error;
}

async function writeSupabaseRoster(client, room, players) {
  const counters = { A: 0, B: 0 };
  const ordered = [...players].sort((a, b) =>
    new Date(a.joined_at || 0).getTime() - new Date(b.joined_at || 0).getTime()
  );
  for (const player of ordered) {
    const slot = player.team === "A" || player.team === "B"
      ? ++counters[player.team]
      : 0;
    const { error } = await client.from("room_players").update({
      team: player.team || "none",
      slot,
      is_captain: !!player.is_captain,
    }).eq("id", player.id).eq("room_id", room.id);
    if (error) throw error;
  }
  await touchSupabaseRoom(client, room);
}

/** Host-only player placement, matching the classic waiting-room rules. */
export const moveSupabaseRoomPlayer = createServerFn({ method: "POST" })
  .middleware(requireSupabaseSession)
  .validator(z.object({
    roomId: z.string().trim().min(1).max(128),
    playerId: z.string().trim().min(1).max(128),
    team: z.enum(["A", "B", "none"]),
  }))
  .handler(async ({ data, context }) => {
    const { actor, room, player: host } = await getSupabaseRoomAccess(context, data.roomId);
    if (!host.is_host) return { ok: false, error: "منشئ الغرفة فقط يمكنه توزيع اللاعبين." };
    if (room.status !== "waiting") return { ok: false, error: "لا يمكن تغيير الفرق بعد بدء المباراة." };
    const client = createSupabaseAdminClient();
    const { data: players, error } = await client.from("room_players")
      .select("id,user_id,team,slot,is_host,is_captain,is_referee,is_bot,joined_at")
      .eq("room_id", room.id).order("joined_at", { ascending: true });
    if (error) throw error;
    const roster = players || [];
    const target = roster.find((p) => p.id === data.playerId);
    if (!target) return { ok: false, error: "اللاعب غير موجود في هذه الغرفة." };
    if (target.is_referee) return { ok: false, error: "الحكم لا يُوزَّع على الفرق. سلّم التحكيم للاعب آخر أولاً." };
    if (data.team !== "none" && roster.filter((p) => p.team === data.team && p.id !== target.id).length >= Number(room.team_size || 2)) {
      return { ok: false, error: "هذا الفريق مكتمل. أخرج لاعباً منه أولاً." };
    }
    const next = roster.map((p) => p.id !== target.id ? p : {
      ...p, team: data.team, is_captain: !!p.is_captain && p.team === data.team,
    });
    await writeSupabaseRoster(client, room, next);
    return { ok: true };
  });

/** Host-only captain assignment; there can be at most one captain per team. */
export const setSupabaseRoomCaptain = createServerFn({ method: "POST" })
  .middleware(requireSupabaseSession)
  .validator(z.object({
    roomId: z.string().trim().min(1).max(128),
    playerId: z.string().trim().min(1).max(128),
  }))
  .handler(async ({ data, context }) => {
    const { room, player: host } = await getSupabaseRoomAccess(context, data.roomId);
    if (!host.is_host) return { ok: false, error: "منشئ الغرفة فقط يمكنه اختيار القائد." };
    if (room.status !== "waiting") return { ok: false, error: "لا يمكن تغيير القائد بعد بدء المباراة." };
    const client = createSupabaseAdminClient();
    const { data: players, error } = await client.from("room_players")
      .select("id,team,is_captain,is_referee,joined_at").eq("room_id", room.id);
    if (error) throw error;
    const roster = players || [];
    const target = roster.find((p) => p.id === data.playerId);
    if (!target) return { ok: false, error: "اللاعب غير موجود في هذه الغرفة." };
    if (target.is_referee || !["A", "B"].includes(target.team)) {
      return { ok: false, error: "وزّع اللاعب على فريق أولاً ثم اختره قائداً." };
    }
    const makeCaptain = !target.is_captain;
    const next = roster.map((p) => p.team === target.team
      ? { ...p, is_captain: p.id === target.id ? makeCaptain : false }
      : p);
    for (const player of next.filter((p) => !!p.is_captain !== !!roster.find((oldPlayer) => oldPlayer.id === p.id)?.is_captain)) {
      const { error: updateError } = await client.from("room_players")
        .update({ is_captain: player.is_captain }).eq("id", player.id).eq("room_id", room.id);
      if (updateError) throw updateError;
    }
    await touchSupabaseRoom(client, room);
    return { ok: true };
  });

/** The first human in an unlinked team may choose its display name. */
export const setSupabaseTeamName = createServerFn({ method: "POST" })
  .middleware(requireSupabaseSession)
  .validator(z.object({
    roomId: z.string().trim().min(1).max(128),
    team: z.enum(["A", "B"]),
    name: z.string().max(20),
  }))
  .handler(async ({ data, context }) => {
    const { actor, room, player: me } = await getSupabaseRoomAccess(context, data.roomId);
    if (room.status !== "waiting") return { ok: false, error: "لا يمكن تغيير اسم الفريق بعد بدء المباراة." };
    if (me.team !== data.team) return { ok: false, error: "لست في هذا الفريق." };
    if (data.team === "A" ? room.team_a_squad_id : room.team_b_squad_id) {
      return { ok: false, error: "اسم هذا الفريق مرتبط بتيم مسجّل ولا يمكن تغييره." };
    }
    const client = createSupabaseAdminClient();
    const { data: players, error } = await client.from("room_players")
      .select("id,user_id,team,is_bot,is_referee,joined_at").eq("room_id", room.id);
    if (error) throw error;
    const first = (players || []).filter((p) => p.team === data.team && !p.is_bot && !p.is_referee)
      .sort((a, b) => new Date(a.joined_at || 0).getTime() - new Date(b.joined_at || 0).getTime())[0];
    if (!first || first.id !== me.id || first.user_id !== actor.id) {
      return { ok: false, error: "أول لاعب يدخل الفريق هو من يكتب اسمه." };
    }
    const name = String(data.name || "").replace(/\s+/g, " ").trim().slice(0, 20);
    const patch = data.team === "A" ? { team_a_name: name } : { team_b_name: name };
    const { error: updateError } = await client.from("rooms").update(patch).eq("id", room.id);
    if (updateError) throw updateError;
    await touchSupabaseRoom(client, room);
    return { ok: true, name };
  });



function cleanSupabaseNickname(value, fallback) {
  const name = String(value ?? "").replace(/\s+/g, " ").trim().slice(0, 20);
  return name.length >= 2 ? name : String(fallback || "لاعب").slice(0, 20);
}

async function closeSupabaseRoomRecords(client, roomId) {
  for (const table of ["room_players", "submissions", "match_results", "match_events", "power_uses", "sabotages", "saboteur_votes", "room_messages"]) {
    const { error } = await client.from(table).delete().eq("room_id", roomId);
    if (error && error.code !== "42P01") throw error;
  }
  const { error } = await client.from("rooms").delete().eq("id", roomId);
  if (error) throw error;
}

async function releaseSupabaseOtherRooms(client, userId) {
  const { data: seats, error: seatError } = await client.from("room_players")
    .select("id,room_id,is_host").eq("user_id", userId);
  if (seatError) throw seatError;
  for (const seat of seats || []) {
    const { data: room, error } = await client.from("rooms").select("*").eq("id", seat.room_id).maybeSingle();
    if (error) throw error;
    if (!room) {
      const { error: cleanupError } = await client.from("room_players").delete().eq("id", seat.id);
      if (cleanupError) throw cleanupError;
    } else if (room.status === "playing") return room;
    else if (room.status === "waiting") {
      if (seat.is_host) await closeSupabaseRoomRecords(client, room.id);
      else {
        const { error: deleteError } = await client.from("room_players").delete().eq("id", seat.id);
        if (deleteError) throw deleteError;
        const { count, error: countError } = await client.from("room_players")
          .select("id", { count: "exact", head: true }).eq("room_id", room.id);
        if (countError) throw countError;
        const { error: updateError } = await client.from("rooms").update({
          players_count: count || 0, sync_tick: Number(room.sync_tick || 0) + 1,
          last_activity: new Date().toISOString(),
        }).eq("id", room.id);
        if (updateError) throw updateError;
      }
    }
  }
  return null;
}

async function maybeApplySupabaseSquadNames(client, room, players) {
  const seated = players.filter((p) => !p.is_bot && !p.is_referee && ["A", "B"].includes(p.team));
  if (seated.length < 2) return;
  const { data: squads, error } = await client.from("squads").select("id,name,member_ids")
    .order("created_date", { ascending: false }).limit(100);
  if (error) throw error;
  const patch = {};
  for (const team of ["A", "B"]) {
    if (team === "A" ? room.team_a_squad_id : room.team_b_squad_id) continue;
    const members = seated.filter((p) => p.team === team);
    const match = (squads || []).find((squad) =>
      members.filter((p) => (Array.isArray(squad.member_ids) ? squad.member_ids : []).includes(p.user_id)).length >= 2
    );
    if (match) {
      patch[team === "A" ? "team_a_squad_id" : "team_b_squad_id"] = match.id;
      patch[team === "A" ? "team_a_name" : "team_b_name"] = match.name;
    }
  }
  if (Object.keys(patch).length) {
    const { error: updateError } = await client.from("rooms").update(patch).eq("id", room.id);
    if (updateError) throw updateError;
  }
}

export const createSupabaseRoom = createServerFn({ method: "POST" })
  .middleware(requireSupabaseSession)
  .validator(z.object({
    teamSize: z.number().int().min(2).max(3), rounds: z.number().int().min(1).max(9).optional(),
    nickname: z.string().max(24).optional(), powersEnabled: z.boolean().optional(),
    allowedPowers: z.array(z.enum(["freeze", "hint", "reveal", "attempt", "double"])).max(5).optional(),
    saboteurEnabled: z.boolean().optional(), timerMode: z.enum(["timed", "open"]).optional(),
    refereeEnabled: z.boolean().optional(),
  }))
  .handler(async ({ data, context }) => {
    const actor = getVerifiedSupabaseActor(context);
    const client = createSupabaseAdminClient();
    const busy = await releaseSupabaseOtherRooms(client, actor.id);
    if (busy) return { ok: false, error: "أنت في مباراة جارية. أكملها أولاً قبل إنشاء غرفة جديدة." };
    let code = "";
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const candidate = String(Math.floor(100000 + Math.random() * 900000));
      const { data: existing, error } = await client.from("rooms").select("id").eq("code", candidate).limit(1);
      if (error) throw error;
      if (!existing?.length) { code = candidate; break; }
    }
    if (!code) return { ok: false, error: "تعذّر إنشاء كود غرفة الآن. حاول مرة أخرى." };
    const name = cleanSupabaseNickname(data.nickname, actor.display_name || actor.full_name || actor.email || "لاعب");
    const now = new Date().toISOString(), allowed = data.powersEnabled ? (data.allowedPowers || []) : [];
    const { data: room, error: roomError } = await client.from("rooms").insert({
      code, status: "waiting", team_size: data.teamSize, rounds: data.rounds ?? 5,
      players_count: 1, current_round: 0, total_rounds: 0, challenge_ids: [],
      round_started_at: null, round_duration_sec: 0, timer_mode: data.timerMode === "open" ? "open" : "timed",
      powers_enabled: !!data.powersEnabled && allowed.length > 0, allowed_powers: allowed,
      saboteur_enabled: !!data.saboteurEnabled, saboteur_user_id: "", saboteur_revealed: false,
      saboteur_caught: false, saboteur_rewarded: false, referee_enabled: !!data.refereeEnabled,
      referee_player_id: "", referee_user_id: "", sync_tick: 1, last_activity: now,
    }).select("*").single();
    if (roomError) {
      if (roomError.code === "23505") return { ok: false, error: "كود الغرفة اتولد بالتزامن. حاول مرة أخرى." };
      throw roomError;
    }
    const { data: hostSeat, error: seatError } = await client.from("room_players").insert({
      room_id: room.id, user_id: actor.id, name, avatar_url: actor.avatar_url || "",
      team: "none", slot: 0, is_host: true, is_captain: false, is_referee: !!data.refereeEnabled,
      last_seen: now, joined_at: now,
    }).select("id").single();
    if (seatError) {
      await client.from("rooms").delete().eq("id", room.id);
      throw seatError;
    }
    if (data.refereeEnabled) {
      const { error: updateError } = await client.from("rooms").update({
        referee_player_id: hostSeat.id, referee_user_id: actor.id,
      }).eq("id", room.id);
      if (updateError) throw updateError;
      const { error: eventError } = await client.from("match_events").insert({
        room_id: room.id, kind: "referee", message: name + " حكم المباراة",
        actor_user_id: actor.id, actor_name: name, team: "none",
      });
      if (eventError) throw eventError;
    }
    return { ok: true, roomId: room.id, code };
  });

export const joinSupabaseRoom = createServerFn({ method: "POST" })
  .middleware(requireSupabaseSession)
  .validator(z.object({ code: z.string().trim().min(1).max(12), nickname: z.string().max(24).optional() }))
  .handler(async ({ data, context }) => {
    const actor = getVerifiedSupabaseActor(context), client = createSupabaseAdminClient();
    const code = String(data.code || "").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).replace(/[^0-9]/g, "");
    if (code.length !== 6) return { ok: false, error: "كود الغرفة يتكوّن من ٦ أرقام." };
    const { data: room, error: roomError } = await client.from("rooms")
      .select("*").eq("code", code).eq("status", "waiting").maybeSingle();
    if (roomError) throw roomError;
    if (!room) return { ok: false, error: "لا توجد غرفة مفتوحة بهذا الكود." };
    const { data: players, error: playersError } = await client.from("room_players")
      .select("id,user_id,name,team,slot,is_host,is_captain,is_referee,is_bot,joined_at")
      .eq("room_id", room.id).order("joined_at", { ascending: true });
    if (playersError) throw playersError;
    const roster = players || [];
    if (roster.some((p) => p.user_id === actor.id)) return { ok: true, roomId: room.id };
    const capacity = Number(room.team_size || 2) * 2 + (room.referee_enabled ? 1 : 0);
    if (roster.length >= capacity) return { ok: false, error: "الغرفة ممتلئة بالكامل." };
    const busy = await releaseSupabaseOtherRooms(client, actor.id);
    if (busy && busy.id !== room.id) return { ok: false, error: "أنت في مباراة جارية. أكملها أولاً قبل الانضمام لغرفة جديدة." };
    const { data: squads, error: squadError } = await client.from("squads")
      .select("member_ids").order("created_date", { ascending: false }).limit(100);
    if (squadError) throw squadError;
    const squad = (squads || []).find((entry) => (Array.isArray(entry.member_ids) ? entry.member_ids : []).includes(actor.id));
    let team = "none";
    if (squad) {
      const mates = roster.filter((p) => (squad.member_ids || []).includes(p.user_id) && ["A", "B"].includes(p.team));
      team = ["A", "B"].find((candidate) =>
        mates.some((p) => p.team === candidate) && roster.filter((p) => p.team === candidate).length < Number(room.team_size || 2)
      ) || "none";
    }
    const now = new Date().toISOString();
    const name = cleanSupabaseNickname(data.nickname, actor.display_name || actor.full_name || actor.email || "لاعب");
    const { data: joined, error: joinError } = await client.from("room_players").insert({
      room_id: room.id, user_id: actor.id, name, avatar_url: actor.avatar_url || "",
      team, slot: 0, is_host: false, is_captain: false, last_seen: now, joined_at: now,
    }).select("id,team").single();
    if (joinError) {
      if (joinError.code === "23505") return { ok: true, roomId: room.id };
      throw joinError;
    }
    const updated = [...roster, joined];
    const counters = { A: 0, B: 0 };
    for (const player of updated) {
      const slot = ["A", "B"].includes(player.team) ? ++counters[player.team] : 0;
      const { error } = await client.from("room_players").update({ slot }).eq("id", player.id).eq("room_id", room.id);
      if (error) throw error;
    }
    const { error: updateError } = await client.from("rooms").update({
      players_count: updated.length, sync_tick: Number(room.sync_tick || 0) + 1, last_activity: now,
    }).eq("id", room.id);
    if (updateError) throw updateError;
    await maybeApplySupabaseSquadNames(client, room, [...roster, { ...joined, user_id: actor.id, is_bot: false, is_referee: false }]);
    return { ok: true, roomId: room.id };
  });

export const leaveSupabaseRoom = createServerFn({ method: "POST" })
  .middleware(requireSupabaseSession)
  .validator(z.object({ roomId: z.string().trim().min(1).max(128) }))
  .handler(async ({ data, context }) => {
    const actor = getVerifiedSupabaseActor(context), client = createSupabaseAdminClient();
    const { data: room, error: roomError } = await client.from("rooms").select("*").eq("id", data.roomId).maybeSingle();
    if (roomError) throw roomError;
    if (!room) return { ok: true };
    const { data: players, error: playersError } = await client.from("room_players")
      .select("id,user_id,name,is_host,is_referee,is_bot,joined_at").eq("room_id", room.id).order("joined_at", { ascending: true });
    if (playersError) throw playersError;
    const roster = players || [], me = roster.find((p) => p.user_id === actor.id);
    if (!me) return { ok: true };
    const humansLeft = roster.filter((p) => p.id !== me.id && !p.is_bot && !p.is_referee);
    if (me.is_host) {
      if (room.status !== "playing" || !humansLeft.length) {
        await closeSupabaseRoomRecords(client, room.id);
        return { ok: true, closed: true };
      }
      const { error } = await client.from("room_players").update({ is_host: true }).eq("id", humansLeft[0].id);
      if (error) throw error;
    }
    const { error: deleteError } = await client.from("room_players").delete().eq("id", me.id);
    if (deleteError) throw deleteError;
    const patch = {
      players_count: Math.max(0, roster.length - 1), sync_tick: Number(room.sync_tick || 0) + 1,
      last_activity: new Date().toISOString(),
    };
    if (me.is_referee) Object.assign(patch, { referee_enabled: false, referee_player_id: "", referee_user_id: "" });
    const { error: updateError } = await client.from("rooms").update(patch).eq("id", room.id);
    if (updateError) throw updateError;
    return { ok: true };
  });


/**
 * Finds the current user's resumable room without returning room/player secrets.
 * Stale and finished rooms are ignored; cleanup is left to a separate,
 * transactional maintenance operation.
 */
export const findSupabaseActiveRoom = createServerFn({ method: "POST" })
  .middleware(requireSupabaseSession)
  .validator(z.object({}))
  .handler(async ({ context }) => {
    const actor = getVerifiedSupabaseActor(context);
    const client = createSupabaseAdminClient();

    const { data: seats, error: seatsError } = await client
      .from("room_players")
      .select("room_id,joined_at")
      .eq("user_id", actor.id)
      .order("joined_at", { ascending: false })
      .limit(20);

    if (seatsError) throw seatsError;
    if (!seats?.length) return { ok: true, roomId: "", status: "" };

    const roomIds = [...new Set(seats.map((seat) => seat.room_id).filter(Boolean))];
    const { data: rooms, error: roomsError } = await client
      .from("rooms")
      .select("id,status,last_activity,created_date")
      .in("id", roomIds);

    if (roomsError) throw roomsError;

    const now = Date.now();
    const room = (rooms || [])
      .filter((entry) => entry.status === "waiting" || entry.status === "playing")
      .filter((entry) => {
        const timestamp = new Date(entry.last_activity || entry.created_date || 0).getTime();
        return Number.isFinite(timestamp) && timestamp > 0 && now - timestamp <= 60 * 60 * 1000;
      })
      .sort((a, b) =>
        new Date(b.last_activity || b.created_date).getTime() -
        new Date(a.last_activity || a.created_date).getTime()
      )[0];

    return room
      ? { ok: true, roomId: room.id, status: room.status }
      : { ok: true, roomId: "", status: "" };
  });
