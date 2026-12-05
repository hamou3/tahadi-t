// مقارنة الإجابات: توحيد الأرقام العربية والإنجليزية، وإزالة التشكيل والفواصل
// حتى لا يخسر اللاعب لأن إجابته مكتوبة بشكل مختلف عن الإجابة المحفوظة.
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const FA_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

export function normalizeAnswer(value) {
  if (value === null || value === undefined) return "";
  let text = String(value).trim().toLowerCase();
  text = text.replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)));
  text = text.replace(/[۰-۹]/g, (d) => String(FA_DIGITS.indexOf(d)));
  text = text.replace(/[\p{M}\u0640]/gu, "");
  text = text.replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ؤ/g, "و").replace(/ئ/g, "ي");
  text = text.replace(/[\s\-_,،.;؛:!؟?"'«»(){}|/\\+*=ـ]/g, "");
  text = text.replaceAll("[", "").replaceAll("]", "");
  return text;
}

export function isAnswerCorrect(solution, given, answerType) {
  if (!solution) return false;
  const expected = normalizeAnswer(solution.answer);
  const answer = normalizeAnswer(given);
  if (!answer || !expected) return false;
  if (answerType === "number" || answerType === "player") {
    const a = Number(answer);
    const b = Number(expected);
    if (!Number.isNaN(a) && !Number.isNaN(b)) return a === b;
  }
  return answer === expected;
}

export function formatClock(totalSeconds) {
  const safe = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}