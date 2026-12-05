// مخزن محتوى ألعاب الحفلة: يختار عناصر لم يشاهدها اللاعبون الموجودون في الغرفة،
// ولو المخزون غير المشاهَد خلص يطلب من المحرك عناصر جديدة ويحفظها لبقية المباريات.
import { generatePartyItems } from "@/lib/party-content-ai.server";
import {
  COURT_CASES,
  DRAW_WORDS,
  SIDE_QUESTIONS,
  SILENT_ARAB,
  SILENT_EGYPTIAN,
  TABOO_WORDS,
  WAVE_QUESTIONS,
} from "@/lib/party-content";

const MAX_NEW_PER_CALL = 16;
const POOL_LIMIT = 300;
const asList = (value) => (Array.isArray(value) ? value : value?.items ?? []);

/** مفتاح ثابت لكل عنصر حتى نعرف مين شافه قبل كده. */
export function contentKey(mode, item) {
  if (mode === "draw" || mode === "taboo") return `${mode}:${item?.word || ""}`;
  if (mode === "silent") return `silent:${item?.label || ""}`;
  if (mode === "wave" || mode === "side") return `${mode}:${item?.question || ""}`;
  return `court:${item?.claim || ""}`;
}

/** المحتوى المكتوب داخل اللعبة، بنفس شكل عناصر المحرك المولّدة. */
function staticItems(mode, variant) {
  if (mode === "draw") return DRAW_WORDS.map((item) => ({ word: item.word }));
  if (mode === "taboo") return TABOO_WORDS.map((item) => ({ word: item.word, banned: item.banned }));
  if (mode === "silent")
    return (variant === "arab" ? SILENT_ARAB : SILENT_EGYPTIAN).map((item) => ({
      label: item.label,
      category: item.category,
    }));
  if (mode === "wave") return WAVE_QUESTIONS.map((item) => ({ question: item.question, options: item.options }));
  if (mode === "side") return SIDE_QUESTIONS.map((item) => ({ question: item.question, options: item.options }));
  if (mode === "court") return COURT_CASES.map((item) => ({ claim: item.claim, detail: item.detail }));
  return [];
}

const shuffle = (items) => [...items].sort(() => Math.random() - 0.5);

/**
 * يرجّع عدد `need` عنصراً لم يشاهدها اللاعبون في `viewers`، ويعلّمهم أنها شوهدت.
 * لو المخزون غير المشاهَد أقل من المطلوب، يولّد المحرك عناصر جديدة؛
 * ولو التوليد فشل يكمل بأقدم العناصر مشاهدةً حتى لا تتوقف اللعبة.
 */
export async function loadContentPack(database, mode, need, variant = "", viewers = []) {
  const count = Math.max(0, Math.min(60, Number(need) || 0));
  if (!count) return [];

  const pool = new Map();
  for (const item of staticItems(mode, variant)) pool.set(contentKey(mode, item), item);

  const rows = asList(
    await database.entities.PartyContent.filter({ mode }, "-created_date", POOL_LIMIT).catch(() => []),
  );
  for (const row of rows) {
    if ((row.variant || "") !== (variant || "")) continue;
    let payload = null;
    try {
      payload = JSON.parse(row.payload);
    } catch {
      payload = null;
    }
    if (payload) pool.set(contentKey(mode, payload), payload);
  }

  const people = [...new Set((Array.isArray(viewers) ? viewers : []).filter(Boolean))];
  const seenRows = people.length
    ? asList(await database.entities.ContentSeen.filter({ mode, user_id: { $in: people } }).catch(() => []))
    : [];

  const seenByPerson = new Map(people.map((id) => [id, new Set()]));
  const seenAt = new Map();
  for (const row of seenRows) {
    seenByPerson.get(row.user_id)?.add(row.key);
    const stamp = new Date(row.seen_at || 0).getTime();
    if (!seenAt.has(row.key) || stamp > seenAt.get(row.key)) seenAt.set(row.key, stamp);
  }
  const seenAny = new Set(seenRows.map((row) => row.key));

  const fresh = [...pool.entries()].filter(([key]) => !seenAny.has(key));

  if (fresh.length < count) {
    const deficit = Math.min(MAX_NEW_PER_CALL, count - fresh.length);
    const created = await generatePartyItems(database, mode, deficit, variant).catch(() => []);
    if (created.length) {
      await database.entities.PartyContent.bulkCreate(
        created.map((payload) => ({
          mode,
          variant: variant || "",
          payload: JSON.stringify(payload),
          source: "ai",
          times_used: 0,
          last_used_at: "",
        })),
      ).catch(() => null);
      for (const payload of created) {
        const key = contentKey(mode, payload);
        if (pool.has(key)) continue;
        pool.set(key, payload);
        fresh.push([key, payload]);
      }
    }
  }

  const chosen = shuffle(fresh).slice(0, count);
  if (chosen.length < count) {
    const picked = new Set(chosen.map(([key]) => key));
    const recycled = [...pool.entries()]
      .filter(([key]) => !picked.has(key))
      .sort((a, b) => (seenAt.get(a[0]) || 0) - (seenAt.get(b[0]) || 0));
    chosen.push(...recycled.slice(0, count - chosen.length));
  }

  // تسجيل المشاهدة لكل لاعب في الغرفة، فالعناصر دي مش هترجع لهم تاني.
  if (people.length && chosen.length) {
    const stamp = new Date().toISOString();
    const adds = [];
    for (const person of people) {
      const own = seenByPerson.get(person) || new Set();
      for (const [key] of chosen) {
        if (own.has(key)) continue;
        adds.push({ user_id: person, mode, variant: variant || "", key, seen_at: stamp });
      }
    }
    if (adds.length) await database.entities.ContentSeen.bulkCreate(adds).catch(() => null);
  }

  return chosen.map(([, item]) => item);
}