// Server-only: يولّد لغزاً واحداً ويتحقق منه ثم يحفظه، ويجهّز ألغازاً جديدة
// تكفي جولات المباراة كلما نفدت الألغاز المتاحة أو غاب نوع من الأنواع.
import { askJson } from "@/lib/llm.server";
import {
  CHALLENGE_TYPES,
  DRAFT_SCHEMA,
  VERIFY_SCHEMA,
  buildChallengePrompt,
  buildVerifyPrompt,
  challengeRecordFromDraft,
  validateDraft,
  validateVerification,
} from "@/lib/challenge-ai.server";

const DIFFICULTY_LADDER = ["easy", "medium", "medium", "hard", "hard", "expert"];
const asList = (value) => (Array.isArray(value) ? value : value?.items ?? []);

// توليد ثم تحقق مستقل. إن رُفض اللغز تُعاد المحاولة مع أسباب الرفض.
export async function generateDraft(database, { type, difficulty, avoid = [] }) {
  let reasons = [];
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const prompt = buildChallengePrompt({ type, difficulty, avoidTitles: avoid, rejectReasons: reasons });
    const raw = await askJson(database, { prompt, schema: DRAFT_SCHEMA });
    const check = validateDraft(raw);
    if (!check.ok) {
      reasons = check.errors;
      continue;
    }
    const verdict = await askJson(database, {
      prompt: buildVerifyPrompt(check.draft),
      schema: VERIFY_SCHEMA,
    });
    const verification = validateVerification(verdict, check.draft);
    if (verification.ok) return { ok: true, draft: check.draft };
    reasons = verification.problems;
  }
  return { ok: false, errors: reasons };
}

export async function saveDraft(database, draft, { autoApprove = false } = {}) {
  const record = challengeRecordFromDraft(draft);
  const challenge = await database.entities.Challenge.create(
    autoApprove ? { ...record, is_active: true, review_status: "approved" } : record,
  );
  await database.entities.ChallengeSolution.create({
    challenge_id: challenge.id,
    answer: draft.answer,
    pieces: draft.pieces,
    note: draft.solution_logic,
  });
  return challenge;
}

function shuffle(items) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * يضمن وجود ألغاز جديدة (لم تُلعب) تكفي جولات المباراة، ووجود لغز واحد على الأقل
 * من كل نوع، ويولّد الناقص تلقائياً. كل نداء يولّد عدداً محدوداً حتى لا يطول الطلب.
 */
export async function ensureFreshPool(database, { rounds, teamSize, maxNew = 2, seenIds = new Set() }) {
  const active = asList(await database.entities.Challenge.filter({ is_active: true }, { limit: 200 }));
  const playable = active.filter((challenge) => {
    if ((challenge.review_status || "approved") !== "approved") return false;
    const min = Number(challenge.players_min ?? 2);
    const max = Number(challenge.players_max ?? 3);
    return min <= teamSize && max >= teamSize;
  });
  // «جديد» معناه إن اللاعبين اللي في الغرفة ما شافوهوش، مش إنه ما اتلعبش في الدنيا.
  const unused = playable.filter((challenge) => !seenIds.has(challenge.id));
  const usedTypes = new Set(unused.map((challenge) => challenge.type));
  const absentTypes = shuffle(CHALLENGE_TYPES.filter((type) => !usedTypes.has(type)));
  const missing = Math.max(0, rounds - unused.length);

  if (missing === 0 && !absentTypes.length) {
    return { ok: true, ready: unused.length, needed: rounds, created: 0, pending: 0 };
  }

  const avoid = [...active]
    .sort((a, b) => new Date(b.created_date || 0).getTime() - new Date(a.created_date || 0).getTime())
    .slice(0, 30)
    .map((challenge) => challenge.title)
    .filter(Boolean);

  const target = Math.min(maxNew, missing + absentTypes.length);
  let created = 0;

  for (let index = 0; index < target; index += 1) {
    const type = absentTypes[0] ?? shuffle(CHALLENGE_TYPES)[0];
    const position = unused.length + created;
    const step = Math.min(
      DIFFICULTY_LADDER.length - 1,
      Math.floor((position * DIFFICULTY_LADDER.length) / Math.max(1, rounds)),
    );
    const result = await generateDraft(database, {
      type,
      difficulty: DIFFICULTY_LADDER[step],
      avoid: active.map((challenge) => challenge.title).filter(Boolean).slice(-25),
    });
    if (!result.ok) {
      // نوع تعذّر توليده: نجرّب نوعاً آخر في المحاولة التالية بدل تكرار نفس النوع.
      if (absentTypes[0] === type) absentTypes.push(absentTypes.shift());
      continue;
    }
    await saveDraft(database, result.draft, { autoApprove: true });
    created += 1;
    if (absentTypes[0] === type) absentTypes.shift();
  }

  const pending = Math.max(0, missing - created) + absentTypes.length;
  return { ok: true, ready: unused.length + created, needed: rounds, created, pending };
}