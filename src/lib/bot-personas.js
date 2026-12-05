// شخصيات المنافسين الافتراضيين ومستوياتهم. ملف مشترك بين الواجهة والخادم.

export const BOT_LEVELS = {
  easy: {
    label: "سهل",
    note: "يخطئ كثيراً ويحتاج وقتاً أطول",
    delay: [34, 50],
    info: "partial",
  },
  medium: {
    label: "متوسط",
    note: "يحل معظم الألغاز العادية",
    delay: [20, 33],
    info: "duo",
  },
  hard: {
    label: "صعب",
    note: "دقة عالية وسرعة ملحوظة",
    delay: [11, 19],
    info: "full",
  },
  legendary: {
    label: "أسطوري",
    note: "أعلى سرعة وأعلى دقة",
    delay: [4, 9],
    info: "full",
  },
};

export const BOT_LEVEL_KEYS = ["easy", "medium", "hard", "legendary"];

export const BOT_LEVEL_OPTIONS = BOT_LEVEL_KEYS.map((value) => ({ value, ...BOT_LEVELS[value] }));

export const BOT_LEVEL_CHOICES = [
  { value: "mixed", label: "حسب الشخصية", note: "كل شخصية بمستواها المميز" },
  ...BOT_LEVEL_OPTIONS,
];

export const BOT_PERSONAS = [
  {
    key: "raad",
    name: "رعد",
    style: "هجومي متسرع، يجيب قبل أن يكمل زملاؤه",
    level: "hard",
    speed: 0.88,
    avatar:
      "https://media.base44.com/images/public/6b0b3a6d26a3c6602d3c1e1c/b6f9a2a42b36e9bcb895fbb3d91cf412_generated_image.png",
  },
  {
    key: "lujain",
    name: "لُجين",
    style: "هادئة ودقيقة، تجمع كل التفاصيل قبل الإجابة",
    level: "hard",
    speed: 1.1,
    avatar:
      "https://media.base44.com/images/public/6b0b3a6d26a3c6602d3c1e1c/fc42d8b179ea7f3fe2dd23cb34372f04_generated_image.png",
  },
  {
    key: "fahd",
    name: "فهد",
    style: "متوازن، يحل معظم الألغاز العادية",
    level: "medium",
    speed: 1,
    avatar:
      "https://media.base44.com/images/public/6b0b3a6d26a3c6602d3c1e1c/fa5132c04969338c6e8414c37e1b8adc_generated_image.png",
  },
  {
    key: "najm",
    name: "نجم",
    style: "متحمس، يخطئ كثيراً ويتحسن مع الوقت",
    level: "easy",
    speed: 0.95,
    avatar:
      "https://media.base44.com/images/public/6b0b3a6d26a3c6602d3c1e1c/1731296f30ac8821cce45b2d051a076b_generated_image.png",
  },
  {
    key: "salwa",
    name: "سلوى",
    style: "محللة باردة تفضّل الألغاز المنطقية",
    level: "medium",
    speed: 1.05,
    avatar:
      "https://media.base44.com/images/public/6b0b3a6d26a3c6602d3c1e1c/dbe11aeb8c74026fe83d8bd4d4637876_generated_image.png",
  },
  {
    key: "mazen",
    name: "مازن",
    style: "أسطوري، يكاد لا يخطئ",
    level: "legendary",
    speed: 0.9,
    avatar:
      "https://media.base44.com/images/public/6b0b3a6d26a3c6602d3c1e1c/b6e478795e5f2f2177373cc8bbd9cbcd_generated_image.png",
  },
];

export function personaByKey(key) {
  return BOT_PERSONAS.find((persona) => persona.key === key) || null;
}

export function levelLabel(level) {
  return BOT_LEVELS[level]?.label || BOT_LEVELS.medium.label;
}