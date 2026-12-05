// منطق المنافس الافتراضي: ما يراه من معلومات، ومتى يجيب، وكيف تُقرأ إجابته.
// دوال خالصة لا تلمس قاعدة البيانات ولا ترى الإجابة الصحيحة أبداً.
import { normalizeAnswer } from "@/lib/answer-utils";
import { CHALLENGE_LABELS } from "@/components/game/labels";
import { BOT_LEVELS, personaByKey } from "@/lib/bot-personas";

function hashRatio(seed) {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return ((hash >>> 0) % 1000) / 1000;
}

function clip(text, ratio) {
  const value = String(text || "");
  if (value.length <= 28) return value;
  const slice = value.slice(0, Math.max(24, Math.floor(value.length * ratio)));
  const lastSpace = slice.lastIndexOf(" ");
  return `${(lastSpace > 14 ? slice.slice(0, lastSpace) : slice).trim()}…`;
}

/**
 * المعلومات التي يراها المنافس حسب مستواه: السهل تصل إليه معلومة زميله ناقصة،
 * والمتوسط يرى معلومة زميل واحد، والصعب والأسطوري يريان كل معلومات الفريق.
 */
export function visiblePieces({ level, pieces, mySlot, teammateSlots }) {
  const slot = Number(mySlot || 1);
  const own = String(pieces[slot - 1] || "");
  const slots = teammateSlots.map((entry) => Number(entry.slot)).sort((a, b) => a - b);
  const neutralSlot = slots.length ? Math.max(...slots) : slot;
  const others = [...teammateSlots]
    .filter((entry) => Number(entry.slot) !== slot)
    .sort((a, b) => Number(a.slot) - Number(b.slot))
    .map((entry) => ({ slot: Number(entry.slot), name: entry.name, text: String(pieces[Number(entry.slot) - 1] || "") }))
    .filter((entry) => entry.text);

  const tier = BOT_LEVELS[level]?.info || "duo";
  const visible = [];
  if (own) visible.push({ label: "معلوماتك", text: own });

  // المستوى السهل: قطعة الزميل الأخيرة هي التأكيد المحايد، فلا تكفي وحدها للحل.
  if (tier === "partial") {
    // قطعة التأكيد المحايدة موجودة فقط في الفرق الثلاثية؛ في الفريق الثنائي القطعتان ضروريتان.
    if (slots.length >= 3 && neutralSlot !== slot && pieces[neutralSlot - 1]) {
      visible.push({ label: "تأكيد وصل من الفريق", text: String(pieces[neutralSlot - 1]) });
    } else if (others[0]) {
      visible.push({ label: `معلومة ${others[0].name} وصلتك ناقصة`, text: clip(others[0].text, 0.5) });
    }
  }
  if (tier === "duo" && others[0]) {
    visible.push({ label: `معلومة زميلك ${others[0].name}`, text: others[0].text });
  }
  if (tier === "full") {
    others.forEach((entry) => visible.push({ label: `معلومة زميلك ${entry.name}`, text: entry.text }));
  }
  return visible;
}

/** وقت الإجابة بالثواني من بداية الجولة: يختلف بالمستوى وطبع الشخصية. */
export function botDelaySec({ level, personaKey, roomId, roundIndex, durationSec }) {
  const meta = BOT_LEVELS[level] || BOT_LEVELS.medium;
  const persona = personaByKey(personaKey);
  const ratio = hashRatio(`${roomId}:${roundIndex}:${personaKey || "bot"}`);
  const base = meta.delay[0] + (meta.delay[1] - meta.delay[0]) * ratio;
  const speed = Number(persona?.speed || 1);
  const ceiling = Math.max(8, Number(durationSec || 60) - 4);
  return Math.min(ceiling, Math.max(3, Math.round(base * speed)));
}

export const SOLVER_SCHEMA = {
  type: "object",
  properties: {
    answer: { type: "string", description: "الإجابة النهائية فقط: كلمة واحدة أو رقم واحد، بلا شرح" },
    confidence: { type: "number", description: "ثقة المنافس في إجابته من ٠ إلى ١" },
    reason: { type: "string", description: "سطر واحد يوضح كيف وصل إلى الإجابة من المعلومات المتاحة" },
  },
  required: ["answer", "confidence", "reason"],
};

export function buildSolverPrompt({ type, prompt, answerType, level, personaName, personaStyle, pieces }) {
  const numeric = answerType === "number" || answerType === "player";
  const lines = [
    `أنت اللاعب «${personaName}» في لعبة جماعية عربية اسمها «تحدي التفاهم»${personaStyle ? `، وطبعك: ${personaStyle}` : ""}.`,
    "اللعبة: فريقان يتنافسان على نفس اللغز، وكل لاعب يرى معلومة مختلفة عن زملائه ولا يرى معلوماتهم مباشرة.",
    "أنت لا تعرف الإجابة الصحيحة ولا تراها، ولا ترى إلا المعلومات المذكورة أدناه فقط.",
    `مستواك: ${BOT_LEVELS[level]?.label || "متوسط"}.`,
    "",
    `نوع التحدي: ${CHALLENGE_LABELS[type] || "تحدي"}`,
    `التعليمات التي يراها الفريق كله: ${prompt}`,
    "المعلومات المتاحة لك:",
    ...pieces.map((piece) => `- ${piece.label}: ${piece.text}`),
    "",
    numeric
      ? "أعد الإجابة النهائية كرقم واحد فقط (بالأرقام اللاتينية) بلا أي شرح."
      : "أعد الإجابة النهائية كلمة واحدة فقط بلا تشكيل وبلا جملة.",
    "إن كانت المعلومات ناقصة فاستنتج أفضل إجابة ممكنة من المتاح لك، ولا تكتب «لا أعرف» ولا تشرح.",
    "reason: سطر واحد فقط يوضح الاستنتاج.",
    "أعد JSON مطابقاً للمخطط فقط.",
  ];
  return lines.join("\n");
}

/** تنظيف إجابة المنافس قبل تسجيلها بنفس قواعد مقارنة إجابات اللاعبين. */
export function sanitizeBotAnswer(value, answerType) {
  let text = String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^["'«»\s]+|["'«»\s.،,]+$/g, "");
  text = text.replace(/^(الإجابة|الجواب|الحل)\s*(هي|هو|:)?\s*/u, "").trim();
  if (!text) return "";

  if (answerType === "number" || answerType === "player") {
    const digits = normalizeAnswer(text).match(/\d+/);
    return digits ? digits[0] : "";
  }

  const words = text.split(" ").filter(Boolean);
  const chosen = words.length <= 3 ? text : words[0];
  return chosen.replace(/[^\u0621-\u064A0-9\s-]/g, "").trim().slice(0, 48);
}