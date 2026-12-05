/**
 * نظام الخبرة والمستويات والإنجازات.
 * الحساب كله يجري في الخادم عند انتهاء المباراة، والواجهة تقرأ النتيجة فقط.
 */

export const XP_RULES = { base: 30, perCorrect: 20, win: 70, draw: 30, perfect: 40 };

export function xpForLevel(level) {
  const target = Math.max(1, Math.floor(Number(level) || 1));
  return 60 * (target - 1) * target;
}

export function levelFromXp(xp) {
  const total = Math.max(0, Math.floor(Number(xp) || 0));
  let level = 1;
  while (level < 99 && total >= xpForLevel(level + 1)) level += 1;
  return level;
}

export function levelProgress(xp) {
  const total = Math.max(0, Math.floor(Number(xp) || 0));
  const level = levelFromXp(total);
  const floor = xpForLevel(level);
  const next = xpForLevel(level + 1);
  const span = Math.max(1, next - floor);
  const into = total - floor;
  return {
    xp: total,
    level,
    floor,
    next,
    into,
    remaining: Math.max(0, next - total),
    percent: Math.min(100, Math.round((into / span) * 100)),
  };
}

export const ACHIEVEMENTS = [
  { id: "first_win", title: "أول انتصار", description: "الفوز بأول مباراة.", icon: "trophy" },
  { id: "streak_3", title: "ثلاثية", description: "ثلاثة انتصارات متتالية.", icon: "flame" },
  { id: "streak_5", title: "سلسلة ذهبية", description: "خمسة انتصارات متتالية.", icon: "crown" },
  { id: "solver_10", title: "عقل سريع", description: "حل ١٠ ألغاز صحيحة.", icon: "brain" },
  { id: "solver_50", title: "خبير الألغاز", description: "حل ٥٠ لغزاً صحيحاً.", icon: "gem" },
  { id: "veteran_10", title: "لاعب متمرّس", description: "لعب ١٠ مباريات.", icon: "medal" },
  { id: "perfect_match", title: "مباراة كاملة", description: "الفوز دون أي إجابة خاطئة.", icon: "sparkles" },
  { id: "big_room", title: "لمّة الأصدقاء", description: "اللعب في مباراة من ٦ لاعبين.", icon: "users" },
  { id: "saboteur_ghost", title: "شبح المباراة", description: "إتمام تخريبك دون أن يكتشفك الفريق.", icon: "ghost" },
  { id: "saboteur_hunter", title: "كاشف المخرب", description: "التصويت الصحيح على المخرب.", icon: "search" },
];

export const ACHIEVEMENT_IDS = ACHIEVEMENTS.map((entry) => entry.id);

export function achievementById(id) {
  return ACHIEVEMENTS.find((entry) => entry.id === id) || null;
}

/** الإنجازات التي يستحقها اللاعب بعد تطبيق نتيجة المباراة على إحصائه. */
export function evaluateAchievements(stats, context = {}) {
  const earned = [];
  const add = (id, condition) => {
    if (condition) earned.push(id);
  };
  add("first_win", Number(stats.wins || 0) >= 1);
  add("streak_3", Number(stats.best_streak || 0) >= 3);
  add("streak_5", Number(stats.best_streak || 0) >= 5);
  add("solver_10", Number(stats.correct_answers || 0) >= 10);
  add("solver_50", Number(stats.correct_answers || 0) >= 50);
  add("veteran_10", Number(stats.matches || 0) >= 10);
  add("perfect_match", !!context.perfect);
  add("big_room", Number(context.playersCount || 0) >= 6);
  return earned;
}

export async function ensureProfile(database, userId, name, avatar) {
  const found = await database.entities.PlayerProfile.filter({ user_id: userId });
  const list = Array.isArray(found) ? found : found?.items ?? [];
  if (list.length) return list[0];
  return database.entities.PlayerProfile.create({
    user_id: userId,
    display_name: name || "لاعب",
    avatar_url: avatar || "",
    xp: 0,
    level: 1,
    matches: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    correct_answers: 0,
    wrong_answers: 0,
    win_streak: 0,
    best_streak: 0,
    achievements: [],
  });
}

/** منح خبرة مباشرة (تحدي يومي، مكافآت المخرب) مع تحديث المستوى والإنجازات. */
export async function grantXp(database, { userId, name, avatar, amount, achievementIds = [] }) {
  const gain = Math.max(0, Math.round(Number(amount) || 0));
  const profile = await ensureProfile(database, userId, name, avatar);
  const xp = Number(profile.xp || 0) + gain;
  const achievements = Array.from(new Set([...(profile.achievements || []), ...achievementIds]));
  await database.entities.PlayerProfile.update(profile.id, {
    xp,
    level: levelFromXp(xp),
    achievements,
    display_name: name || profile.display_name || "لاعب",
  });
  return { xp, level: levelFromXp(xp), gain };
}

/**
 * يمنح كل لاعب بشري خبرته وإحصاءه وسجل مباراته بعد انتهاء المباراة.
 * تُستدعى مرة واحدة لكل غرفة، والمنافسون الافتراضيون لا يملكون ملفات.
 */
export async function awardMatchProgress(
  database,
  { room, players, submissions, roundPlan, winner, finishedAt, teamLabels },
) {
  const roster = players || [];
  // الحكم خارج الفريقين فلا يدخل في سجل المباريات ولا يُمنح خبرة الفوز.
  const humans = roster.filter((player) => !player.is_bot && !player.is_referee && player.user_id);
  if (!humans.length) return 0;

  const rounds = (roundPlan || []).length;
  const labels = teamLabels || {};
  const subs = submissions || [];
  let awarded = 0;

  for (const player of humans) {
    // حماية من الصرف المزدوج: لكل لاعب سطر واحد فقط في كل غرفة.
    const recorded = await database.entities.PlayerMatch.filter({
      room_id: room.id,
      user_id: player.user_id,
    });
    if ((Array.isArray(recorded) ? recorded : recorded?.items ?? []).length) continue;

    const mine = subs.filter((entry) => entry.user_id === player.user_id);
    const correct = mine.filter((entry) => entry.is_correct).length;
    const wrong = mine.filter((entry) => !entry.is_correct).length;
    const isWinner = !!winner && winner === player.team;
    const isDraw = !winner;
    const perfect = isWinner && wrong === 0 && rounds > 0 && correct === rounds;
    const xpGain =
      XP_RULES.base +
      correct * XP_RULES.perCorrect +
      (isWinner ? XP_RULES.win : isDraw ? XP_RULES.draw : 0) +
      (perfect ? XP_RULES.perfect : 0);

    const profile = await ensureProfile(database, player.user_id, player.name, player.avatar_url);
    const winStreak = isWinner ? Number(profile.win_streak || 0) + 1 : 0;
    const stats = {
      xp: Number(profile.xp || 0) + xpGain,
      matches: Number(profile.matches || 0) + 1,
      wins: Number(profile.wins || 0) + (isWinner ? 1 : 0),
      losses: Number(profile.losses || 0) + (!isWinner && !isDraw ? 1 : 0),
      draws: Number(profile.draws || 0) + (isDraw ? 1 : 0),
      correct_answers: Number(profile.correct_answers || 0) + correct,
      wrong_answers: Number(profile.wrong_answers || 0) + wrong,
      win_streak: winStreak,
      best_streak: Math.max(Number(profile.best_streak || 0), winStreak),
    };
    const level = levelFromXp(stats.xp);
    const earned = evaluateAchievements(stats, { perfect, playersCount: humans.length, rounds });
    const achievements = Array.from(new Set([...(profile.achievements || []), ...earned]));

    await database.entities.PlayerProfile.update(profile.id, {
      ...stats,
      level,
      achievements,
      display_name: player.name || profile.display_name || "لاعب",
      avatar_url: player.avatar_url ?? profile.avatar_url ?? "",
      last_played_at: finishedAt,
    });

    await database.entities.PlayerMatch.create({
      room_id: room.id,
      room_code: room.code,
      user_id: player.user_id,
      player_name: player.name || "لاعب",
      team: player.team,
      team_label: labels[player.team] || (player.team === "B" ? "الفريق الأزرق" : "الفريق البنفسجي"),
      is_winner: isWinner,
      is_draw: isDraw,
      correct_count: correct,
      wrong_count: wrong,
      total_time_sec: Math.round(
        mine.reduce((total, entry) => total + Number(entry.elapsed_sec || 0) + Number(entry.penalty_sec || 0), 0),
      ),
      rounds_total: rounds,
      players_count: humans.length,
      xp_earned: xpGain,
      level_after: level,
      teammates: roster
        .filter((entry) => entry.team === player.team && entry.id !== player.id)
        .map((entry) => entry.name)
        .join(" · "),
      opponents: roster
        .filter((entry) => entry.team !== player.team)
        .map((entry) => entry.name)
        .join(" · "),
      played_at: finishedAt,
    });

    awarded += 1;
  }

  return awarded;
}