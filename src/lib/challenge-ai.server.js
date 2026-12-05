// Server-only: يبني أمر التوليد للذكاء الاصطناعي، ثم يتحقق من اللغز قبل حفظه.
// لا يصل هذا الملف إلى المتصفح، والإجابة الصحيحة لا تُرسل لأي لاعب قبل نهاية الجولة.
import { normalizeAnswer } from "@/lib/answer-utils";

export const CHALLENGE_TYPES = [
  "odd_one_out",
  "math",
  "code",
  "geometry",
  "ordering",
  "missing_letters",
  "memory",
  "riddle",
  "emoji",
  "who_am_i",
];
export const DIFFICULTIES = ["easy", "medium", "hard", "expert"];

const TYPE_NAMES = {
  odd_one_out: "اكتشاف المختلف",
  math: "الرياضيات والمعادلات",
  code: "فك الشفرات",
  geometry: "الأشكال الهندسية والمكعبات",
  ordering: "ترتيب العناصر",
  missing_letters: "الكلمات والحروف الناقصة",
  memory: "الذاكرة والتذكر",
  riddle: "الأحاجي والوصف الغامض",
  emoji: "الرموز التعبيرية",
  who_am_i: "من أنا؟",
};

const DIFFICULTY_NAMES = { easy: "سهل", medium: "متوسط", hard: "صعب", expert: "خبير" };

const TYPE_RULES = {
  odd_one_out:
    "كل لاعب يحصل على قائمة من أربعة عناصر. ثلاث قوائم تنتمي إلى فئة واحدة مشتركة، وفي قائمة واحدة فقط عنصر واحد لا ينتمي إلى تلك الفئة. الإجابة هي ذلك العنصر الغريب نفسه. لا تذكر اسم الفئة ولا أي تعليمات مثل «استبعد الفاكهة» في أي قطعة، ولا تكتب «كل ما سبق خضروات».",
  math:
    "وزّع أرقام المعادلة وعملياتها على اللاعبين. القطعة الأولى والثانية معاً تحتويان كل الأرقام والعمليات اللازمة، والقطعة الثالثة تأكيد رقمي بسيط (مثل: الناتج زوجي) بلا إعادة للخطوات. الإجابة رقم صحيح موجب.",
  code:
    "شفرة بسيطة ومتسقة تماماً: اكتب جدول المفتاح صريحاً في القطعة الأولى بقيمة واحدة صحيحة لكل حرف (بلا عملية إضافية مربكة)، والنص المشفّر في القطعة الثانية، والقطعة الثالثة تأكيد محايد. الإجابة ناتج فك الشفرة فقط.",
  geometry:
    "لغز عدّ مكعبات أو مساحات: القطعة الأولى أبعاد الجزء الأول، والقطعة الثانية أبعاد الجزء الثاني أو عدد الطبقات، والقطعة الثالثة تأكيد (مثل: الناتج فردي). لا تذكر مكعبات مفقودة إن كان الناتج مجموعاً كاملاً. الإجابة رقم.",
  ordering:
    "اطلب تحديد عنصر واحد فقط (الأثقل أو الأرخص أو الأطول)، وأعطِ في القطعة الأولى والثانية مقارنات أو قياسات تخص عناصر مختلفة، والقطعة الثالثة تأكيد. الإجابة اسم ذلك العنصر وحده، لا ترتيباً كاملاً ولا كلمة «ثم».",
  missing_letters:
    "كلمة عربية واحدة: القطعة الأولى أول حرفين من الكلمة، والقطعة الثانية الحرف الأخير مع عدد حروف الكلمة، والقطعة الثالثة تأكيد محايد (مثل نوع الكلمة). لا تكرر حرفاً في أكثر من قطعة، والإجابة الكلمة كاملة بلا تشكيل.",
  memory:
    "لغز تذكّر: القطعة الأولى قائمة من ٣ إلى ٥ عناصر والقطعة الثانية قائمة أخرى، وتختفي القطعتان بعد ١٢ ثانية. الإجابة هي العنصر المشترك الوحيد بين القائمتين أو عدد العناصر المشتركة. القطعة الثالثة تأكيد محايد لا يذكر العدد ولا العنصر (مثل: القائمتان مرتبتان أبجدياً).",
  riddle:
    "أحجية واحدة عن شيء معروف (حيوان أو مكان أو أداة أو طعام). كل قطعة جملة وصفية غامضة من زاوية مختلفة: الأولى عن الشكل أو الحجم، والثانية عن الاستخدام أو الوقت، والثالثة تأكيد محايد. لا تذكر اسم الشيء في أي قطعة، والإجابة اسمه وحده.",
  emoji:
    "كل لاعب يحصل على ٢ إلى ٣ رموز تعبيرية فقط لا غير، ومجموع رموز الفريق الثلاثة يشير إلى كلمة أو عبارة واحدة مشهورة (أكلة أو فيلم أو مكان أو مهنة). لا تكتب الكلمة ولا حروفها داخل أي قطعة، ولا تشرح الرموز، والإجابة كلمة واحدة.",
  who_am_i:
    "شخصية مشهورة أو مهنة أو مكان معروف. كل لاعب يحصل على صفتين قصيرتين من زاويتين مختلفتين (مثل مجال الشهرة، أو الزمن، أو مكان الأصل)، ولا يُذكر الاسم في أي قطعة. الإجابة اسم الشخصية أو المهنة أو المكان في كلمة واحدة.",
};

const DIFFICULTY_RULES = {
  easy: "سهل: خطوة واحدة واضحة، أرقام صغيرة، بلا عناصر مشتّتة.",
  medium: "متوسط: خطوتان أو ثلاث، ويحتاج اللاعبان إلى تبادل المعلومات بصوت عالٍ.",
  hard: "صعب: ثلاث خطوات مع معلومة مشتّتة واحدة، وأرقام أكبر، ويحتاج دمج القطع الثلاث.",
  expert: "خبير: سلسلة استنتاج من أربع خطوات على الأقل مع مشتّت، ويستحيل حله دون دمج كل القطع، ويبقى قابلاً للحل في ٤٥ ثانية لمن يتحدث بوضوح.",
};

export const DRAFT_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string", description: "عنوان قصير بالعربية من ثلاث إلى ست كلمات" },
    type: { type: "string", enum: CHALLENGE_TYPES },
    difficulty: { type: "string", enum: DIFFICULTIES },
    prompt: { type: "string", description: "التعليمات المشتركة التي تظهر لكل اللاعبين، بلا كشف للإجابة" },
    answer: { type: "string", description: "الإجابة الصحيحة النهائية فقط، قصيرة وبلا شرح" },
    answer_type: { type: "string", enum: ["text", "number"] },
    pieces: {
      type: "array",
      description: "ثلاث قطع نصية بالضبط، قطعة لكل لاعب حسب رقمه",
      items: { type: "string" },
    },
    solution_logic: { type: "string", description: "شرح من سطرين لكيفية دمج القطع للوصول إلى الإجابة" },
    unique_answer: { type: "boolean", description: "هل الإجابة واحدة لا تحتمل تأويلاً" },
    pieces_sufficient: { type: "boolean", description: "هل القطع معاً كافية للوصول إلى الإجابة" },
    no_single_piece_is_sufficient: { type: "boolean", description: "هل يستحيل حل اللغز بقطعة واحدة منفردة" },
    answer_role: { type: "string", enum: ["any", "captain", "slot"] },
    answer_slot: { type: "number", description: "١ أو ٢ أو ٣ عند اختيار slot" },
    max_attempts: { type: "number" },
    penalty_sec: { type: "number" },
    reveal_seconds: { type: "number", description: "٠ لإبقاء القطعة ظاهرة، و١٢ لألغاز الذاكرة" },
  },
  required: [
    "title",
    "type",
    "difficulty",
    "prompt",
    "answer",
    "answer_type",
    "pieces",
    "solution_logic",
    "unique_answer",
    "pieces_sufficient",
    "no_single_piece_is_sufficient",
    "answer_role",
    "answer_slot",
    "max_attempts",
    "penalty_sec",
    "reveal_seconds",
  ],
};

export function buildChallengePrompt({ type, difficulty, avoidTitles = [], rejectReasons = [] }) {
  const typeName = TYPE_NAMES[type] || TYPE_NAMES.math;
  const difficultyName = DIFFICULTY_NAMES[difficulty] || DIFFICULTY_NAMES.medium;
  const lines = [
    "أنت محرّك توليد ألغاز للعبة جماعية عربية اسمها «تحدي التفاهم».",
    "اللعبة: فريقان، كل فريق من لاعبين أو ثلاثة، وكل لاعب يرى معلومة مختلفة عن زملائه ولا يرى معلوماتهم. الفريق يتحدث بصوت عالٍ لدمج المعلومات والوصول إلى إجابة واحدة.",
    "",
    `أنشئ لغزاً واحداً فقط من نوع «${typeName}» بمستوى صعوبة «${difficultyName}».`,
    "زمن الجولة ٦٠ ثانية، فيجب أن يكون اللغز قابلاً للحل بالكلام في أقل من ٤٥ ثانية لفريق متوسط الخبرة.",
    "",
    "قواعد إلزامية:",
    "١. كل النصوص بالعربية الفصحى المبسطة، بلا كلمات إنجليزية وبلا شرح زائد.",
    "٢. قسّم المعلومات إلى ثلاث قطع بالضبط، قطعة لكل لاعب حسب رقمه.",
    "٣. القطعتان الأولى والثانية يجب أن تكونا كافيتين معاً لحل اللغز، لأن الفريق قد يكون لاعبين فقط. القطعة الثالثة تأكيد محايد لا يكشف الإجابة ولا يعطي عددها ولا يناقض القطعتين.",
    "٤. لا تحتوي أي قطعة منفردة على الإجابة كاملة ولا تكفي وحدها لاستنتاجها.",
    "٥. الإجابة كلمة واحدة فقط أو رقم واحد: بلا مسافات، وبلا كلمة «ثم»، وبلا ترتيب كامل للعناصر، وبلا تشكيل.",
    "٥أ. لا توجد أي معلومة متناقضة بين القطع أو بينها وبين الإجابة. دمج القطعة الأولى والثانية يجب أن يؤدي حرفياً إلى الإجابة، واذكر هذا الدمج خطوة بخطوة في solution_logic.",
    "٦. التعليمات (prompt) تظهر لكل اللاعبين: اكتب فيها المطلوب فقط دون كشف الإجابة أو أي معلومة من القطع.",
    "٧. لا تكرر أي لغز سابق، وغيّر الفكرة والأرقام والأسماء.",
    `٨. ${DIFFICULTY_RULES[difficulty] || DIFFICULTY_RULES.medium}`,
    `٩. تفصيل النوع: ${TYPE_RULES[type] || TYPE_RULES.math}`,
    "١٠. في حقل answer اكتب الإجابة النهائية فقط. وفي answer_type اختر number إذا كانت الإجابة رقماً، وإلا text.",
    "١١. اختر من يرسل الإجابة عبر answer_role: any لأي لاعب، أو captain لقائد الفريق، أو slot مع رقم اللاعب في answer_slot. نوّع الاختيار ولا تجعله any دائماً.",
    "١٢. penalty_sec بين ١٠ و١٥، وmax_attempts بين ١ و٢، وreveal_seconds صفر إلا في ألغاز الذاكرة فاجعله ١٢.",
    "١٣. بعد كتابة اللغز تحقق منه بنفسك ثم أعد الحقول المنطقية: unique_answer (الإجابة واحدة)، pieces_sufficient (القطع كافية معاً)، no_single_piece_is_sufficient (لا تكفي قطعة وحدها).",
  ];

  if (avoidTitles.length) {
    lines.push("", "لا تشبه هذه الألغاز المستخدمة سابقاً:", ...avoidTitles.slice(0, 25).map((t) => `- ${t}`));
  }
  if (rejectReasons.length) {
    lines.push("", "محاولتك السابقة رُفضت للأسباب التالية، صحّحها:", ...rejectReasons.map((r) => `- ${r}`));
  }
  lines.push("", "أعد النتيجة على شكل JSON مطابق للمخطط المطلوب فقط.");
  return lines.join("\n");
}

const text = (value) => String(value ?? "").replace(/\s+/g, " ").trim();

/**
 * التحقق من صحة اللغز قبل قبوله في المكتبة: بنية كاملة، إجابة محددة،
 * قطع مختلفة تكفي معاً ولا تكفي إحداها وحدها.
 */
export function validateDraft(draft) {
  const errors = [];
  const title = text(draft?.title);
  const prompt = text(draft?.prompt);
  const answer = text(draft?.answer);
  const type = CHALLENGE_TYPES.includes(draft?.type) ? draft.type : null;
  const difficulty = DIFFICULTIES.includes(draft?.difficulty) ? draft.difficulty : null;
  const pieces = (Array.isArray(draft?.pieces) ? draft.pieces : []).map(text).filter(Boolean);
  const answerType = draft?.answer_type === "number" || /^-?\d+$/.test(normalizeAnswer(answer)) ? "number" : "text";

  if (!type) errors.push("نوع التحدي غير معروف.");
  if (!difficulty) errors.push("مستوى الصعوبة غير معروف.");
  if (title.length < 3 || title.length > 60) errors.push("العنوان يجب أن يكون بين ٣ و٦٠ حرفاً.");
  if (prompt.length < 10 || prompt.length > 400) errors.push("التعليمات يجب أن تكون بين ١٠ و٤٠٠ حرف.");
  if (!answer || answer.length > 48) errors.push("الإجابة مفقودة أو طويلة جداً.");
  if (pieces.length !== 3) errors.push("يجب أن تكون القطع ثلاثاً بالضبط، قطعة لكل لاعب.");
  // قطع الرموز التعبيرية قصيرة بطبيعتها (كل رمز حرفان)، فحدّها الأدنى أقل.
  const minPieceLength = type === "emoji" ? 2 : 3;
  if (pieces.some((piece) => piece.length < minPieceLength || piece.length > 320)) {
    errors.push("طول إحدى القطع غير مناسب.");
  }
  if (new Set(pieces.map((piece) => normalizeAnswer(piece))).size !== pieces.length) {
    errors.push("القطع مكررة، ويجب أن تختلف معلومات كل لاعب.");
  }
  if (answerType === "number" && !/^-?\d+(\.\d+)?$/.test(normalizeAnswer(answer))) {
    errors.push("نوع الإجابة رقمي لكن الإجابة ليست رقماً.");
  }
  if (answerType === "text" && answer.split(/\s+/).length > 1) {
    errors.push("الإجابة النصية يجب أن تكون كلمة واحدة فقط، بلا جملة أو ترتيب كامل.");
  }
  if (draft?.unique_answer !== true) errors.push("المحرك لم يؤكد أن الإجابة واحدة لا تحتمل تأويلاً.");
  if (draft?.pieces_sufficient !== true) errors.push("المحرك لم يؤكد أن القطع كافية للوصول إلى الحل.");
  if (draft?.no_single_piece_is_sufficient !== true) errors.push("المحرك لم يؤكد أن قطعة واحدة لا تكفي للحل.");

  // تسريب الإجابة داخل قطعة واحدة. نتجاهله في الأنواع التي تظهر فيها الإجابة داخل القطع بطبيعة اللغز:
  // «اكتشاف المختلف» الإجابة عنصر ظاهر، و«الذاكرة» العنصر المشترك يجب أن يظهر في القائمتين،
  // و«الترتيب» المقارنات تذكر العناصر بأسمائها.
  const normalizedAnswer = normalizeAnswer(answer);
  const answerVisibleByDesign = ["odd_one_out", "memory", "ordering"].includes(type);
  if (type && !answerVisibleByDesign && normalizedAnswer.length >= 4) {
    if (pieces.some((piece) => normalizeAnswer(piece).includes(normalizedAnswer))) {
      errors.push("إحدى القطع تحتوي الإجابة كاملة، وهذا يفسد اللغز.");
    }
  }

  const answerRole = ["any", "captain", "slot"].includes(draft?.answer_role) ? draft.answer_role : "any";
  const answerSlot = Math.min(3, Math.max(1, Number(draft?.answer_slot) || 1));

  return {
    ok: errors.length === 0,
    errors,
    draft: {
      title,
      type,
      difficulty,
      prompt,
      answer,
      answer_type: answerType,
      pieces,
      solution_logic: text(draft?.solution_logic).slice(0, 400),
      answer_role: answerRole,
      answer_slot: answerRole === "slot" ? answerSlot : 1,
      max_attempts: Math.min(2, Math.max(1, Number(draft?.max_attempts) || 2)),
      penalty_sec: Math.min(20, Math.max(5, Number(draft?.penalty_sec) || 10)),
      reveal_seconds: type === "memory" ? 12 : 0,
    },
  };
}

export function challengeRecordFromDraft(draft) {
  return {
    title: draft.title,
    type: draft.type,
    difficulty: draft.difficulty,
    prompt: draft.prompt,
    duration_sec: 60,
    penalty_sec: draft.penalty_sec,
    max_attempts: draft.max_attempts,
    answer_role: draft.answer_role,
    answer_slot: draft.answer_slot,
    players_min: 2,
    players_max: 3,
    answer_type: draft.answer_type,
    piece_type: "text",
    reveal_seconds: draft.reveal_seconds,
    is_active: false,
    source: "ai",
    review_status: "pending",
    times_used: 0,
    ai_notes: draft.solution_logic,
    sort_order: 0,
  };
}

export const VERIFY_SCHEMA = {
  type: "object",
  properties: {
    verdict: { type: "string", enum: ["accept", "reject"] },
    solvable: { type: "boolean", description: "هل تكفي القطعتان الأولى والثانية معاً للوصول إلى الإجابة" },
    unique_answer: { type: "boolean", description: "هل الإجابة واحدة لا تحتمل تأويلاً" },
    single_piece_reveals_answer: { type: "boolean", description: "هل تكفي قطعة واحدة أو تكشف الإجابة" },
    consistent: { type: "boolean", description: "هل كل الأرقام والحقائق متسقة بين القطع والإجابة" },
    answer_format_ok: { type: "boolean", description: "هل الإجابة كلمة واحدة أو رقم واحد" },
    rebuilt_answer: {
      type: "string",
      description: "الإجابة التي تنتجها القطعتان الأولى والثانية فعلياً بعد الدمج، مكتوبة كما هي بلا شرح",
    },
    problems: { type: "array", items: { type: "string" }, description: "أسباب الرفض بالعربية" },
  },
  required: [
    "verdict",
    "solvable",
    "unique_answer",
    "single_piece_reveals_answer",
    "consistent",
    "answer_format_ok",
    "rebuilt_answer",
    "problems",
  ],
};

/**
 * مرحلة تحقق مستقلة عن مرحلة التوليد: مدقق صارم يحكم على اللغز
 * قبل السماح بحفظه، فلا تصل الألغاز الغامضة أو المتناقضة إلى اللاعبين.
 */
export function buildVerifyPrompt(draft) {
  return [
    "أنت مدقق ألغاز صارم في لعبة جماعية عربية. مهمتك رفض أي لغز غامض أو متناقض أو غير قابل للحل.",
    "اللعبة: كل لاعب يرى قطعة واحدة فقط، والفريق يتحدث معاً للوصول إلى إجابة واحدة.",
    "",
    `نوع اللغز: ${TYPE_NAMES[draft.type] || draft.type}`,
    `الصعوبة: ${DIFFICULTY_NAMES[draft.difficulty] || draft.difficulty}`,
    `التعليمات التي يراها الجميع: ${draft.prompt}`,
    "القطع:",
    ...draft.pieces.map((piece, index) => `قطعة اللاعب ${index + 1}: ${piece}`),
    `الإجابة المقترحة: ${draft.answer}`,
    `منطق الحل المقترح: ${draft.solution_logic}`,
    "",
    "أجب بصرامة:",
    "١. solvable: هل دمج القطعة الأولى والثانية فقط، بلا معرفة خارجية، يؤدي إلى الإجابة بالضبط؟",
    "٢. unique_answer: هل توجد إجابة واحدة صحيحة فقط؟",
    "٣. single_piece_reveals_answer: هل تكفي قطعة واحدة وحدها، أو تحتوي الإجابة كاملة، أو تعطي عدداً يساوي الإجابة؟ إن نعم فالقيمة true وهذا سبب رفض.",
    "٤. consistent: هل كل الأرقام والحقائق متسقة رياضياً ومنطقياً بين القطع وبينها وبين الإجابة؟ أي تناقض يعني false.",
    "٥. answer_format_ok: هل الإجابة كلمة واحدة أو رقم واحد بلا مسافات وبلا جملة؟",
    "٦. rebuilt_answer: ادمج القطعة الأولى والثانية فعلياً، واكتب الناتج الذي حصلت عليه بالضبط. في ألغاز الحروف اكتب الكلمة الناتجة حرفاً بحرف وطابق عدد الحروف. في الشفرات طبّق المفتاح على النص المشفّر. في الأرقام احسب الناتج. لا تنسخ الإجابة المقترحة إن اختلفت عمّا نتج عندك.",
    "٧. أي تناقض داخل قطعة واحدة (مثل حرف واحد بقيمتين مختلفتين في المفتاح، أو عدد حروف لا يطابق الكلمة) يعني consistent=false.",
    "٨. verdict: accept فقط إذا كان solvable=true وunique_answer=true وsingle_piece_reveals_answer=false وconsistent=true وanswer_format_ok=true، وإلا reject.",
    "٩. problems: اذكر بالعربية سبب كل رفض بدقة، ومصفوفة فارغة عند القبول.",
    "أعد JSON مطابقاً للمخطط فقط.",
  ].join("\n");
}

export function validateVerification(result, draft) {
  const problems = (Array.isArray(result?.problems) ? result.problems : [])
    .map((problem) => String(problem || "").trim())
    .filter(Boolean);
  const expected = normalizeAnswer(draft?.answer);
  const rebuilt = normalizeAnswer(result?.rebuilt_answer);
  // التحقق الحاسم: ما تنتجه القطع فعلياً يجب أن يطابق الإجابة المحفوظة.
  // ألغاز الترتيب تُستثنى لأن دمج القطع ينتج ترتيباً كاملاً بينما الإجابة عنصر واحد.
  if (draft?.type !== "ordering" && (!rebuilt || rebuilt !== expected)) {
    problems.push("الإجابة المحفوظة لا تطابق ما تنتجه القطع عند دمجها.");
  }
  const ok =
    result?.verdict === "accept" &&
    result?.solvable === true &&
    result?.unique_answer === true &&
    result?.single_piece_reveals_answer === false &&
    result?.consistent === true &&
    result?.answer_format_ok === true &&
    problems.length === 0;
  if (ok) return { ok: true, problems: [] };
  return { ok: false, problems: problems.length ? problems : ["لم يجتز اللغز تدقيق الصحة."] };
}