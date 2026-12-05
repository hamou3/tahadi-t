export const CHALLENGE_LABELS = {
  odd_one_out: "اكتشاف المختلف",
  math: "تحديات رياضية",
  code: "فك الشفرات",
  geometry: "أشكال هندسية",
  ordering: "ترتيب العناصر",
  missing_letters: "حروف ناقصة",
  memory: "تحديات الذاكرة",
  riddle: "أحجية",
  emoji: "رموز تعبيرية",
  who_am_i: "من أنا؟",
};

export const CHALLENGE_OPTIONS = Object.entries(CHALLENGE_LABELS).map(([value, label]) => ({ value, label }));

export function challengeLabel(type) {
  return CHALLENGE_LABELS[type] || "تحدي";
}

export const DIFFICULTY_LABELS = {
  easy: "سهل",
  medium: "متوسط",
  hard: "صعب",
  expert: "خبير",
};

export const DIFFICULTY_OPTIONS = Object.entries(DIFFICULTY_LABELS).map(([value, label]) => ({ value, label }));

export function difficultyLabel(value) {
  return DIFFICULTY_LABELS[value] || "متوسط";
}