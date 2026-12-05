import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { isOwnerUser } from "@/lib/owner-fns";
import { CHALLENGE_TYPES, DIFFICULTIES, challengeRecordFromDraft } from "@/lib/challenge-ai.server";
import { generateDraft, saveDraft } from "@/lib/challenge-gen.server";

const asList = (value) => (Array.isArray(value) ? value : value?.items ?? []);
const NO_ACCESS = "هذه الصفحة لمالك الموقع فقط.";

async function ownerDatabase(context) {
  const database = context.getBase44().asServiceRole;
  const allowed = await isOwnerUser(database, context.user);
  return { database, allowed };
}

function nextType(usedTypes) {
  const free = CHALLENGE_TYPES.filter((type) => !usedTypes.includes(type));
  const pool = free.length ? free : CHALLENGE_TYPES;
  return pool[Math.floor(Math.random() * pool.length)];
}

export const generateChallenges = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      type: z.enum(["mix", ...CHALLENGE_TYPES]),
      difficulty: z.enum(DIFFICULTIES),
      count: z.number().int().min(1).max(3),
    }),
  )
  .handler(async ({ data, context }) => {
    const { database, allowed } = await ownerDatabase(context);
    if (!allowed) return { ok: false, error: NO_ACCESS };

    const recent = asList(await database.entities.Challenge.list("-created_date", 40));
    const avoid = recent.map((challenge) => challenge.title).filter(Boolean);

    const created = [];
    const failures = [];

    for (let index = 0; index < data.count; index += 1) {
      const type = data.type === "mix" ? nextType(created.map((item) => item.type)) : data.type;
      const result = await generateDraft(database, {
        type,
        difficulty: data.difficulty,
        avoid: [...avoid, ...created.map((item) => item.title)],
      });
      if (!result.ok) {
        failures.push({ type, errors: result.errors });
        continue;
      }
      const challenge = await saveDraft(database, result.draft);
      created.push({ id: challenge.id, title: challenge.title, type: challenge.type });
    }

    return {
      ok: created.length > 0,
      created,
      failures,
      error: created.length ? "" : "تعذّر توليد لغز صالح الآن. حاول مرة أخرى.",
    };
  });

export const approveChallenge = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const { database, allowed } = await ownerDatabase(context);
    if (!allowed) return { ok: false, error: NO_ACCESS };

    const challenge = await database.entities.Challenge.get(data.id).catch(() => null);
    if (!challenge) return { ok: false, error: "التحدي غير موجود." };
    const solutions = asList(await database.entities.ChallengeSolution.filter({ challenge_id: data.id }));
    if (!solutions.length) return { ok: false, error: "لا يمكن قبول لغز بلا إجابة محفوظة." };

    await database.entities.Challenge.update(data.id, { review_status: "approved", is_active: true });
    return { ok: true };
  });

export const rejectChallenge = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const { database, allowed } = await ownerDatabase(context);
    if (!allowed) return { ok: false, error: NO_ACCESS };

    await database.entities.Challenge.update(data.id, { review_status: "rejected", is_active: false });
    return { ok: true };
  });

// يعيد توليد لغز بديل بنفس النوع والصعوبة، ويستبدل النص والإجابة في نفس السجل.
export const regenerateChallenge = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ id: z.string() }))
  .handler(async ({ data, context }) => {
    const { database, allowed } = await ownerDatabase(context);
    if (!allowed) return { ok: false, error: NO_ACCESS };

    const challenge = await database.entities.Challenge.get(data.id).catch(() => null);
    if (!challenge) return { ok: false, error: "التحدي غير موجود." };
    if (challenge.source !== "ai") return { ok: false, error: "إعادة التوليد متاحة لألغاز المحرك فقط." };

    const recent = asList(await database.entities.Challenge.list("-created_date", 40));
    const avoid = recent.filter((item) => item.id !== challenge.id).map((item) => item.title).filter(Boolean);

    const result = await generateDraft(database, {
      type: challenge.type,
      difficulty: challenge.difficulty || "medium",
      avoid,
    });
    if (!result.ok) return { ok: false, error: `تعذّر توليد بديل صالح: ${result.errors[0] || "حاول مرة أخرى."}` };

    await database.entities.Challenge.update(challenge.id, challengeRecordFromDraft(result.draft));
    const solutions = asList(await database.entities.ChallengeSolution.filter({ challenge_id: challenge.id }));
    if (solutions.length) {
      await database.entities.ChallengeSolution.update(solutions[0].id, {
        answer: result.draft.answer,
        pieces: result.draft.pieces,
        note: result.draft.solution_logic,
      });
    } else {
      await database.entities.ChallengeSolution.create({
        challenge_id: challenge.id,
        answer: result.draft.answer,
        pieces: result.draft.pieces,
        note: result.draft.solution_logic,
      });
    }

    return { ok: true, title: result.draft.title };
  });