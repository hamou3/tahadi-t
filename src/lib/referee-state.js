import { listEvents } from "@/lib/match-events";

const TEAM_LABELS = { A: "الفريق البنفسجي", B: "الفريق الأزرق" };

/**
 * حالة شاشة الحكم: التحدي كاملاً مع الإجابة الصحيحة، وحالة الفريقين،
 * والإجابات ونتائج التحقق، وسجل أحداث المباراة. تُبنى في الخادم فقط،
 * ولا تُرسل إلا لمن سجّل عليه دور الحكم في قاعدة البيانات.
 */
export async function buildRefereeState(database, room, players) {
  const round = Number(room.current_round || 0);
  const challengeId = room.challenge_ids?.[round];
  const challenge = challengeId
    ? await database.entities.Challenge.get(challengeId).catch(() => null)
    : null;
  const solutions = challenge
    ? await database.entities.ChallengeSolution.filter({ challenge_id: challenge.id })
    : [];
  const solution = solutions[0] ?? null;

  const submissions = await database.entities.Submission.filter({ room_id: room.id });
  const roundSubs = submissions.filter((entry) => Number(entry.round_index) === round);
  const duration = Number(room.round_duration_sec || challenge?.duration_sec || 60);
  const openMode = room.timer_mode === "open";

  const teams = ["A", "B"].map((team) => {
    const roster = players
      .filter((player) => player.team === team)
      .sort((a, b) => Number(a.slot || 0) - Number(b.slot || 0));
    const teamSubs = roundSubs.filter((entry) => entry.team === team);
    const solved = teamSubs.find((entry) => entry.is_correct) ?? null;
    return {
      team,
      label: TEAM_LABELS[team],
      players: roster.map((player) => ({
        id: player.id,
        name: player.name,
        slot: Number(player.slot || 0),
        isCaptain: !!player.is_captain,
        isBot: !!player.is_bot,
      })),
      solved: !!solved,
      solveTime: solved ? Number(solved.elapsed_sec || 0) : null,
      wrong: teamSubs.filter((entry) => !entry.is_correct).length,
      penalty: teamSubs.reduce((total, entry) => total + Number(entry.penalty_sec || 0), 0),
      correctCount: new Set(
        submissions.filter((entry) => entry.team === team && entry.is_correct).map((entry) => entry.round_index),
      ).size,
    };
  });

  return {
    isReferee: true,
    round: challenge
      ? {
          index: round,
          total: Number(room.total_rounds || 0),
          title: challenge.title,
          type: challenge.type,
          prompt: challenge.prompt,
          pieceType: challenge.piece_type || "text",
          pieces: (solution?.pieces ?? []).map((text, index) => ({ slot: index + 1, text })),
          answer: solution?.answer ?? "",
          note: solution?.note ?? "",
          timerMode: openMode ? "open" : "timed",
          durationSec: duration,
          endsAt: new Date(new Date(room.round_started_at).getTime() + duration * 1000).toISOString(),
          penaltySec: Number(challenge.penalty_sec ?? 15),
          maxAttempts: Math.max(1, Number(challenge.max_attempts || 2)),
        }
      : null,
    teams,
    submissions: [...roundSubs]
      .sort((a, b) => new Date(a.created_date || 0).getTime() - new Date(b.created_date || 0).getTime())
      .map((entry) => ({
        id: entry.id,
        team: entry.team,
        teamLabel: TEAM_LABELS[entry.team] || "—",
        playerName: entry.player_name || "لاعب",
        answer: entry.answer || "",
        correct: !!entry.is_correct,
        elapsed: Number(entry.elapsed_sec || 0),
      })),
    events: await listEvents(database, room.id, 40),
  };
}