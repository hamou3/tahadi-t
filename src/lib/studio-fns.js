import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { displayName } from "@/lib/user-name";

const db = (context) => context.getBase44().asServiceRole;
const asList = (value) => (Array.isArray(value) ? value : value?.items ?? []);
const MAX_PENDING = 5;
const TYPES = ["odd_one_out", "math", "code", "geometry", "ordering", "missing_letters", "memory"];

/** تحديات يرسلها اللاعبون: تُحفظ قيد المراجعة ولا تدخل أي مباراة قبل اعتماد المالك. */
export async function createPlayerChallenge(database, user, data) {
  const pending = asList(
    await database.entities.Challenge.filter({ author_user_id: user.id, review_status: "pending" }),
  );
  if (pending.length >= MAX_PENDING) {
    return { ok: false, error: "لديك ٥ تحديات قيد المراجعة. انتظر اعتمادها قبل إرسال المزيد." };
  }

  const challenge = await database.entities.Challenge.create({
    title: data.title,
    type: data.type,
    prompt: data.prompt,
    difficulty: data.difficulty,
    source: "player",
    author_name: displayName(user, "لاعب"),
    author_user_id: user.id,
    review_status: "pending",
    is_active: true,
    players_min: 2,
    players_max: 3,
    answer_type: "text",
    piece_type: "text",
    duration_sec: 60,
    penalty_sec: 15,
    max_attempts: 2,
    answer_role: "any",
  });

  await database.entities.ChallengeSolution.create({
    challenge_id: challenge.id,
    answer: data.answer,
    pieces: data.pieces,
  });

  return { ok: true, id: challenge.id };
}

export async function listChallengesOf(database, userId) {
  const rows = asList(
    await database.entities.Challenge.filter({ author_user_id: userId }, { sort: "-created_date", limit: 20 }),
  );
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    type: row.type,
    status: row.review_status || "pending",
    created: row.created_date,
  }));
}

const ChallengeInput = z.object({
  title: z.string().trim().min(4).max(60),
  type: z.enum(TYPES),
  difficulty: z.enum(["easy", "medium", "hard", "expert"]),
  prompt: z.string().trim().min(10).max(300),
  answer: z.string().trim().min(1).max(40),
  pieces: z.array(z.string().trim().min(2).max(120)).length(3),
});

export const submitChallenge = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(ChallengeInput)
  .handler(({ data, context }) => createPlayerChallenge(db(context), context.user, data));

export const listMyChallenges = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(({ context }) => listChallengesOf(db(context), context.user.id));