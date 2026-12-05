// محتوى ألعاب الحفلة: كلمات الرسم وأسئلة «على نفس الموجة».
// محلي بالكامل فلا يستهلك أي توليد أو أرصدة أثناء اللعب.

export const DRAW_WORDS = [
  // سهل
  { word: "شمس", level: "easy" },
  { word: "قمر", level: "easy" },
  { word: "بيت", level: "easy" },
  { word: "باب", level: "easy" },
  { word: "كرسي", level: "easy" },
  { word: "تفاحة", level: "easy" },
  { word: "سمكة", level: "easy" },
  { word: "قطة", level: "easy" },
  { word: "كلب", level: "easy" },
  { word: "سيارة", level: "easy" },
  { word: "شجرة", level: "easy" },
  { word: "كوب", level: "easy" },
  { word: "قلم", level: "easy" },
  { word: "ساعة", level: "easy" },
  { word: "مفتاح", level: "easy" },
  { word: "طائرة", level: "easy" },
  { word: "قارب", level: "easy" },
  { word: "نجمة", level: "easy" },
  { word: "قلب", level: "easy" },
  { word: "جبل", level: "easy" },
  { word: "شمسية", level: "easy" },
  { word: "نظارة", level: "easy" },
  { word: "جزمة", level: "easy" },
  { word: "قبعة", level: "easy" },
  { word: "كتاب", level: "easy" },
  { word: "ملعقة", level: "easy" },
  { word: "بيضة", level: "easy" },
  { word: "موزة", level: "easy" },
  // متوسط
  { word: "زرافة", level: "medium" },
  { word: "دلفين", level: "medium" },
  { word: "سلحفاة", level: "medium" },
  { word: "بركان", level: "medium" },
  { word: "مرآة", level: "medium" },
  { word: "مروحة", level: "medium" },
  { word: "ثلاجة", level: "medium" },
  { word: "دراجة", level: "medium" },
  { word: "صاروخ", level: "medium" },
  { word: "ديناصور", level: "medium" },
  { word: "فراشة", level: "medium" },
  { word: "عنكبوت", level: "medium" },
  { word: "ميكروفون", level: "medium" },
  { word: "جيتار", level: "medium" },
  { word: "طبيب", level: "medium" },
  { word: "شرطي", level: "medium" },
  { word: "مهرج", level: "medium" },
  { word: "جزيرة", level: "medium" },
  { word: "صحراء", level: "medium" },
  { word: "شلال", level: "medium" },
  { word: "قوس قزح", level: "medium" },
  { word: "برج", level: "medium" },
  { word: "قصر", level: "medium" },
  { word: "خيمة", level: "medium" },
  { word: "سلم", level: "medium" },
  { word: "صياد", level: "medium" },
  { word: "غيمة", level: "medium" },
  { word: "نافورة", level: "medium" },
  // صعب
  { word: "خريطة كنز", level: "hard" },
  { word: "روبوت", level: "hard" },
  { word: "مصعد", level: "hard" },
  { word: "سيرك", level: "hard" },
  { word: "غواصة", level: "hard" },
  { word: "ريشة", level: "hard" },
  { word: "عدسة مكبرة", level: "hard" },
  { word: "طائرة ورقية", level: "hard" },
  { word: "فانوس", level: "hard" },
  { word: "بئر", level: "hard" },
  { word: "مزهرية", level: "hard" },
  { word: "لوحة مفاتيح", level: "hard" },
  { word: "صافرة", level: "hard" },
  { word: "شبكة صيد", level: "hard" },
  { word: "خوذة", level: "hard" },
  { word: "سهم", level: "hard" },
  { word: "مرساة", level: "hard" },
  { word: "غواص", level: "hard" },
];

export const WAVE_QUESTIONS = [
  {
    id: "island",
    question: "لو هتسافر لجزيرة مهجورة، هتاخد حاجة واحدة بس. تختار إيه؟",
    options: ["سكينة", "ولّاعة", "حبل", "مياه", "تليفون"],
  },
  {
    id: "trip",
    question: "أحلى حاجة في السفر؟",
    options: ["الأكل", "الصحبة", "المناظر", "النوم في الفندق", "الصور"],
  },
  {
    id: "snack",
    question: "لو فيه سناك واحد بس هيبقى موجود للأبد، تختار إيه؟",
    options: ["شيبسي", "شوكولاتة", "فشار", "بسكويت", "مكسرات"],
  },
  {
    id: "traffic",
    question: "أكتر حاجة بتعصّبك في الزحمة؟",
    options: ["الصوت العالي", "اللي بيزقّ", "الحر", "الوقت الضايع", "الريحة"],
  },
  {
    id: "childhood",
    question: "أحلى حاجة في الطفولة؟",
    options: ["المصيف", "المصحب", "الأجازة", "الحلويات", "مفيش مسؤوليات"],
  },
  {
    id: "weather",
    question: "أحلى جو عندك؟",
    options: ["شتا وبرق", "صيف وبحر", "ربيع", "خريف", "جو غيم طول اليوم"],
  },
  {
    id: "superpower",
    question: "لو هتاخد قدرة خارقة واحدة، تختار إيه؟",
    options: ["الطيران", "قراءة الأفكار", "الاختفاء", "السفر بالزمن", "القوة الجبارة"],
  },
  {
    id: "morning",
    question: "أول حاجة بتعملها الصبح؟",
    options: ["التليفون", "قهوة", "دش", "ترجع تنام", "تفطر"],
  },
  {
    id: "movie",
    question: "نوع الفيلم المفضل؟",
    options: ["كوميدي", "أكشن", "رعب", "دراما", "أنيميشن"],
  },
  {
    id: "pet",
    question: "لو هتربي حيوان، تختار إيه؟",
    options: ["قط", "كلب", "عصفور", "سمك", "أرنب"],
  },
  {
    id: "food",
    question: "أكلة مش هتزهق منها أبداً؟",
    options: ["كشري", "مكرونة", "مشويات", "رز وخضار", "فطير"],
  },
  {
    id: "money",
    question: "لو معاك فلوس زيادة النهاردة، هتعمل إيه؟",
    options: ["أدخّرها", "أخرج آكل", "أشتري حاجة نفسي فيها", "أساعد حد", "أشتري هدية"],
  },
  {
    id: "fear",
    question: "أكتر حاجة بتخوّفك؟",
    options: ["الظلام", "المرتفعات", "الحشرات", "الزحمة", "الكلام قدام الناس"],
  },
  {
    id: "song",
    question: "أغنية بتفتح مودك على طول؟",
    options: ["أغنية رايقة هادية", "مهرجانات", "أغنية أجنبية", "قديمة وكلاسيك", "قرآن أو أذكار"],
  },
  {
    id: "weekend",
    question: "أحلى حاجة في الويك إند؟",
    options: ["نوم", "خروجة", "أكل", "فيلم", "قعدة مع الأصحاب"],
  },
  {
    id: "school",
    question: "أكتر مادة كنت بتحبها؟",
    options: ["رياضة", "عربي", "علوم", "رسم", "تاريخ"],
  },
  {
    id: "job",
    question: "لو تشتغل شغلانة تانية، تختار إيه؟",
    options: ["طيّار", "شيف", "مذيع", "دكتور", "مصمم"],
  },
  {
    id: "home",
    question: "أهم حاجة في البيت؟",
    options: ["النت", "التكييف", "الأكل", "النضافة", "الهدوء"],
  },
  {
    id: "party",
    question: "في الحفلة بتعمل إيه؟",
    options: ["بترقص", "بتاكل", "بتتكلم مع الكل", "قاعد في النص", "بتمشي بدري"],
  },
  {
    id: "gift",
    question: "أحلى هدية تتوصلك؟",
    options: ["فلوس", "هدية يدوية", "عطر", "كتاب", "خروجة مفاجأة"],
  },
  {
    id: "phone",
    question: "لو التليفون فصل نت لمدة يوم، هتعمل إيه؟",
    options: ["أنام", "أقرأ", "أخرج", "أزور حد", "أتوتر"],
  },
  {
    id: "season",
    question: "أحلى شهر في السنة؟",
    options: ["رمضان", "الصيف", "العيد", "الشتا", "أول السنة"],
  },
  {
    id: "sport",
    question: "رياضة تتابعها أو تحبها؟",
    options: ["كورة", "سباحة", "جيم", "مشي", "مش بحب الرياضة"],
  },
  {
    id: "drink",
    question: "أحلى مشروب بعد الأكل؟",
    options: ["شاي", "قهوة", "عصير", "مياه ساقعة", "مشروب غازي"],
  },
  {
    id: "color",
    question: "لون بيحسّن مودك؟",
    options: ["أزرق", "أسود", "أبيض", "أحمر", "أخضر"],
  },
  {
    id: "night",
    question: "لو صاحي لآخر الليل، بتعمل إيه؟",
    options: ["أتابع مسلسل", "ألعب", "أتكلم مع حد", "أذاكر/أشتغل", "بس بفكر"],
  },
  {
    id: "city",
    question: "تحب تعيش فين؟",
    options: ["مدينة كبيرة", "قرية هادية", "على البحر", "في الجبل", "بره البلد"],
  },
  {
    id: "shopping",
    question: "أول حاجة تشتريها لو دخلت مول؟",
    options: ["أكل", "هدوم", "أحذية", "إلكترونيات", "مفيش، بتمشّى بس"],
  },
  {
    id: "friend",
    question: "الصاحب الحقيقي لازم يكون؟",
    options: ["بيسمعك", "بيضحّكك", "بيصدق معاك", "موجود وقت الشدة", "بيحترم وقتك"],
  },
  {
    id: "talent",
    question: "لو هتتعلم مهارة في شهر، تختار إيه؟",
    options: ["لغة جديدة", "عزف", "رسم", "طبخ", "برمجة"],
  },
  {
    id: "memory",
    question: "أحلى ذكرى في آخر سنة؟",
    options: ["رحلة", "لمة أصحاب", "نجاح", "هدية", "يوم عادي حلو"],
  },
  {
    id: "hotel",
    question: "في الفندق أهم حاجة؟",
    options: ["نضافة", "فطار", "منظر", "سرير مريح", "سعر كويس"],
  },
  {
    id: "scary",
    question: "لو دخلت بيت مسكون، أول رد فعلك؟",
    options: ["أجري", "أضحك", "أصوّر", "أنده على حد", "أكمل عادي"],
  },
  {
    id: "cartoon",
    question: "أحلى كرتون في طفولتك؟",
    options: ["توم وجيري", "سبيستون", "ميكي", "عدنان ولينا", "بكار"],
  },
  {
    id: "sunday",
    question: "أصعب يوم في الأسبوع؟",
    options: ["السبت", "الأحد", "الاثنين", "الخميس", "كلهم زي بعض"],
  },
  {
    id: "dessert",
    question: "أحلى حلويات؟",
    options: ["بسبوسة", "كنافة", "شوكولاتة", "آيس كريم", "كيك"],
  },
];

/** كلمات الرسم: نختار مستوى أعلى مع تقدم الجولات. */
export function pickDrawWords(count, difficulty = "medium") {
  const levels = difficulty === "easy" ? ["easy"] : difficulty === "hard" ? ["medium", "hard"] : ["easy", "medium"];
  const pool = DRAW_WORDS.filter((item) => levels.includes(item.level));
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count).map((item) => item.word);
}

export function pickWaveQuestion(usedIds = []) {
  const fresh = WAVE_QUESTIONS.filter((item) => !usedIds.includes(item.id));
  const pool = fresh.length ? fresh : WAVE_QUESTIONS;
  return pool[Math.floor(Math.random() * pool.length)];
}

/* ------------------------------ ممنوع تقولها ------------------------------ */

export const TABOO_WORDS = [
  { word: "شاي", banned: ["مشروب", "ساخن", "براد", "كوب"] },
  { word: "قهوة", banned: ["بن", "صباح", "فنجان", "كافيين"] },
  { word: "تليفون", banned: ["اتصال", "شاشة", "واتساب", "جيب"] },
  { word: "مطر", banned: ["شتا", "سماء", "مياه", "شمسية"] },
  { word: "مدرسة", banned: ["طلاب", "فصل", "مدرس", "حصة"] },
  { word: "ملعب", banned: ["كورة", "فريق", "جمهور", "مرمى"] },
  { word: "طبيب", banned: ["مستشفى", "مرض", "دوا", "كشف"] },
  { word: "مطعم", banned: ["أكل", "منيو", "جرسون", "حجز"] },
  { word: "سوبر ماركت", banned: ["شراء", "عربية", "رف", "كاشير"] },
  { word: "طيارة", banned: ["سفر", "مطار", "جناح", "طيران"] },
  { word: "بحر", banned: ["سباحة", "رمل", "موج", "ملح"] },
  { word: "صحراء", banned: ["رمل", "جمل", "حر", "واحة"] },
  { word: "جبل", banned: ["قمة", "صعود", "ارتفاع", "حجر"] },
  { word: "قطة", banned: ["مياو", "فرو", "حيوان", "فأر"] },
  { word: "عصفور", banned: ["طيران", "عش", "جناح", "تغريد"] },
  { word: "فرح", banned: ["عروسة", "عريس", "زفة", "مبارك"] },
  { word: "عيد", banned: ["فرحة", "عيدية", "ملابس", "زيارة"] },
  { word: "رمضان", banned: ["صيام", "فانوس", "سحور", "إفطار"] },
  { word: "امتحان", banned: ["ورقة", "درجة", "مراجعة", "قاعة"] },
  { word: "مذاكرة", banned: ["كتاب", "ليلة", "تركيز", "امتحان"] },
  { word: "كورة", banned: ["ملعب", "هدف", "لاعب", "حكم"] },
  { word: "جيم", banned: ["حديد", "عضلات", "تمرين", "عرق"] },
  { word: "سيارة", banned: ["عجلة", "طريق", "بنزين", "سواقة"] },
  { word: "أتوبيس", banned: ["ركاب", "موقف", "خط", "تذكرة"] },
  { word: "مطار", banned: ["طيارة", "سفر", "جواز", "شنطة"] },
  { word: "فندق", banned: ["غرفة", "حجز", "نوم", "إقامة"] },
  { word: "كنافة", banned: ["حلو", "رمضان", "سكر", "جبنة"] },
  { word: "شوكولاتة", banned: ["كاكاو", "حلو", "بار", "هدية"] },
  { word: "بيتزا", banned: ["عجين", "جبنة", "فرن", "إيطالي"] },
  { word: "فشار", banned: ["سينما", "ذرة", "ملح", "كيس"] },
  { word: "نت", banned: ["واي فاي", "تليفون", "تصفح", "سرعة"] },
  { word: "يوتيوب", banned: ["فيديو", "مشاهدة", "قناة", "إعلان"] },
  { word: "انستجرام", banned: ["صور", "ستوري", "متابعة", "لايك"] },
  { word: "واتساب", banned: ["رسالة", "جروب", "تليفون", "محادثة"] },
  { word: "حذاء", banned: ["رجل", "مقاس", "مشي", "رباط"] },
  { word: "نظارة", banned: ["عين", "عدسة", "شمس", "رؤية"] },
  { word: "ساعة", banned: ["وقت", "عقارب", "يد", "دقيقة"] },
  { word: "مفتاح", banned: ["باب", "قفل", "جيب", "فتح"] },
  { word: "مرآة", banned: ["انعكاس", "وش", "حائط", "صورة"] },
  { word: "مروحة", banned: ["هوا", "حر", "سقف", "صيف"] },
  { word: "ثلاجة", banned: ["أكل", "بارد", "مطبخ", "باب"] },
  { word: "مكتبة", banned: ["كتب", "رف", "قراءة", "هدوء"] },
  { word: "حديقة", banned: ["شجر", "عشب", "مشي", "زهور"] },
  { word: "ملاهي", banned: ["لعبة", "تذاكر", "مراجيح", "صراخ"] },
];

const TABOO_INDEX = new Map(TABOO_WORDS.map((item) => [item.word, item.banned]));

/** الكلمات الممنوعة المرتبطة بكلمة معيّنة. */
export function tabooBanned(word) {
  return TABOO_INDEX.get(word) || [];
}

export function pickTabooWords(count) {
  const shuffled = [...TABOO_WORDS].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count).map((item) => item.word);
}

/* ------------------------------ بدّل مكانك ------------------------------ */

export const SIDE_QUESTIONS = [
  { id: "pet", question: "القطة ولا الكلب؟", options: ["قطة", "كلب"] },
  { id: "trip", question: "بحر ولا جبل؟", options: ["بحر", "جبل"] },
  { id: "season", question: "صيف ولا شتا؟", options: ["صيف", "شتا"] },
  { id: "drink", question: "قهوة ولا شاي؟", options: ["قهوة", "شاي"] },
  { id: "meal", question: "فطار ولا عشا؟", options: ["فطار", "عشا"] },
  { id: "device", question: "تليفون جديد ولا لابتوب جديد؟", options: ["تليفون", "لابتوب"] },
  { id: "work", question: "شغل من البيت ولا من المكتب؟", options: ["من البيت", "من المكتب"] },
  { id: "travel", question: "رحلات قصيرة كتير ولا رحلة واحدة طويلة؟", options: ["قصيرة كتير", "واحدة طويلة"] },
  { id: "talk", question: "تتكلم أكتر ولا تسمع أكتر؟", options: ["أتتكلم", "أسمع"] },
  { id: "snack", question: "حلويات ولا مقرمشات؟", options: ["حلويات", "مقرمشات"] },
  { id: "movie", question: "فيلم في البيت ولا خروجة سينما؟", options: ["في البيت", "سينما"] },
  { id: "sleep", question: "تصحى بدري ولا تسهر؟", options: ["أصحى بدري", "أسهر"] },
  { id: "plan", question: "مخطط لكل حاجة ولا عشوائي؟", options: ["مخطط", "عشوائي"] },
  { id: "call", question: "مكالمة ولا رسالة؟", options: ["مكالمة", "رسالة"] },
  { id: "city", question: "مدينة كبيرة ولا قرية هادية؟", options: ["مدينة", "قرية"] },
  { id: "watch", question: "مسلسل ولا ماتش؟", options: ["مسلسل", "ماتش"] },
  { id: "food", question: "أكل بيت ولا أكل بره؟", options: ["أكل بيت", "أكل بره"] },
  { id: "vacation", question: "فلوس زيادة ولا أجازة أطول؟", options: ["فلوس", "أجازة"] },
  { id: "friends", question: "صاحب واحد قريب ولا أصحاب كتير؟", options: ["واحد قريب", "كتير"] },
  { id: "book", question: "كتاب ولا بودكاست؟", options: ["كتاب", "بودكاست"] },
  { id: "forget", question: "تنسى الموبايل ولا تنسى المحفظة؟", options: ["الموبايل", "المحفظة"] },
  { id: "breakfast", question: "فطار حلو ولا فطار مالح؟", options: ["حلو", "مالح"] },
  { id: "sport", question: "تلعب كورة ولا تمشي؟", options: ["كورة", "مشي"] },
  { id: "room", question: "غرفة مرتبة ولا كرسي مليان هدوم؟", options: ["مرتبة", "كرسي هدوم"] },
  { id: "stage", question: "تتكلم قدام الناس ولا تسمع بس؟", options: ["أتكلم", "أسمع"] },
  { id: "outing", question: "قعدة على القهوة ولا خروجة مفاجأة؟", options: ["قهوة", "خروجة"] },
  { id: "cold", question: "مياه ساقعة ولا مشروب غازي؟", options: ["مياه", "غازي"] },
  { id: "music", question: "مزيكا هادية ولا صوت عالي؟", options: ["هادية", "عالي"] },
];

export function pickSideQuestion(usedIds = []) {
  const fresh = SIDE_QUESTIONS.filter((item) => !usedIds.includes(item.id));
  const pool = fresh.length ? fresh : SIDE_QUESTIONS;
  return pool[Math.floor(Math.random() * pool.length)];
}

/* ------------------------------ المحكمة ------------------------------ */

export const COURT_CASES = [
  {
    id: "pizza",
    claim: "اللي بياخد آخر قطعة بيتزا من غير ما يسأل يستاهل عقاب",
    detail: "المتهم: صاحب البيت. الشهود: التلاتة اللي كانوا مستنيين القطعة.",
  },
  {
    id: "alarm",
    claim: "المنبه لازم يرن مرة واحدة بس",
    detail: "قضية الصبح: ضغط «غفوة» عشر مرات مقابل الاستيقاظ من أول مرة.",
  },
  {
    id: "group",
    claim: "لازم نرد على رسايل الجروب المتأخرة",
    detail: "الشاكي: الجروب العائلي. المتهم: اللي بيقرأ وبيسكت.",
  },
  {
    id: "tea",
    claim: "الشاي باللبن أحسن من الشاي بالسكر",
    detail: "قضية المطبخ الكبرى، والحكم هو الذوق.",
  },
  {
    id: "spoiler",
    claim: "اللي بيحرق أحداث المسلسل لازم يدفع غرامة",
    detail: "الشاهد: واحد لسه في الحلقة التانية.",
  },
  {
    id: "wifi",
    claim: "النت في البيت حق أساسي",
    detail: "الشاكي: اللاعب أونلاين. المتهم: راوتر الاستراحة.",
  },
  {
    id: "seats",
    claim: "اللي بيحجز كرسي بحاجة ويمشي ساعة يستاهل يخسره",
    detail: "قضية الكرسي في القهوة.",
  },
  {
    id: "socks",
    claim: "الشراب المفقود في الغسيل بيتسرق",
    detail: "الشهود: كل شراب اتجوز واحد تاني.",
  },
  {
    id: "voice",
    claim: "الرسائل الصوتية الطويلة جريمة",
    detail: "المتهم: ٤ دقايق فويس في جروب الشغل.",
  },
  {
    id: "gym",
    claim: "الاشتراك في الجيم كفاية للصحة",
    detail: "المتهم: واحد دفع ومش راح.",
  },
  {
    id: "leftover",
    claim: "أكل الأمس أطعم من أكل النهاردة",
    detail: "قضية المكرونة بتاعت امبارح.",
  },
  {
    id: "phone",
    claim: "الموبايل يمنع في اللمّة",
    detail: "الشاكي: الصاحب اللي بيحكي وهو بيتكلم في التليفون.",
  },
  {
    id: "study",
    claim: "المذاكرة بالليل أحسن من الصبح",
    detail: "المتهم: الطالب اللي بيسهر.",
  },
  {
    id: "queue",
    claim: "اللي بياخد مكان في الطابور لصاحبه لازم يقول",
    detail: "قضية العيش في الفرن.",
  },
  {
    id: "friday",
    claim: "الجمعة لازم نوم لحد الظهر",
    detail: "المتهم: اللي بيصحّي الناس للفطار.",
  },
  {
    id: "spicy",
    claim: "الأكل الحار تحدّي مش ذوق",
    detail: "الشاكي: المعدة. المتهم: الشطة.",
  },
  {
    id: "gift",
    claim: "الهدية الغالية أحسن من الهدية المعبّرة",
    detail: "قضية عيد الميلاد.",
  },
  {
    id: "traffic",
    claim: "اللي بيسوق بطيء في الحارة السريعة غلطان",
    detail: "الشاهد: كل الناس اللي وراه.",
  },
];

export function pickCourtCase(usedIds = []) {
  const fresh = COURT_CASES.filter((item) => !usedIds.includes(item.id));
  const pool = fresh.length ? fresh : COURT_CASES;
  return pool[Math.floor(Math.random() * pool.length)];
}

/* ------------------------------ بدون كلام ------------------------------ */

// عناصر مشهورة للتمثيل الصامت: أفلام ومسلسلات وشخصيات وأماكن وأكل وعادات.
export const SILENT_EGYPTIAN = [
  { label: "الكيت كات", category: "فيلم" },
  { label: "إسماعيلية رايح جاي", category: "فيلم" },
  { label: "عمارة يعقوبيان", category: "فيلم" },
  { label: "تيتو", category: "فيلم" },
  { label: "الناظر", category: "فيلم" },
  { label: "صعيدي في الجامعة الأمريكية", category: "فيلم" },
  { label: "أبو علي", category: "فيلم" },
  { label: "الفيل الأزرق", category: "فيلم" },
  { label: "هيبتا", category: "فيلم" },
  { label: "كازابلانكا", category: "فيلم" },
  { label: "عسل أسود", category: "فيلم" },
  { label: "إكس لارج", category: "فيلم" },
  { label: "عمر وسلمى", category: "فيلم" },
  { label: "الممر", category: "فيلم" },
  { label: "شمس الزناتي", category: "فيلم" },
  { label: "٦٧٨", category: "فيلم" },
  { label: "الكبير أوي", category: "مسلسل" },
  { label: "الاختيار", category: "مسلسل" },
  { label: "ما وراء الطبيعة", category: "مسلسل" },
  { label: "بـ١٠٠ وش", category: "مسلسل" },
  { label: "لعبة نيوتن", category: "مسلسل" },
  { label: "سابع جار", category: "مسلسل" },
  { label: "أفراح القبة", category: "مسلسل" },
  { label: "ليالي الحلمية", category: "مسلسل" },
  { label: "رأفت الهجان", category: "مسلسل" },
  { label: "يوميات ونيس", category: "مسلسل" },
  { label: "عايزة أتجوز", category: "مسلسل" },
  { label: "تحت الوصاية", category: "مسلسل" },
  { label: "جعفر العمدة", category: "مسلسل" },
  { label: "بطلوع الروح", category: "مسلسل" },
  { label: "حزلقوم", category: "شخصية" },
  { label: "ونيس", category: "شخصية" },
  { label: "بكار", category: "شخصية" },
  { label: "بوجي وطمطم", category: "شخصية" },
  { label: "عادل إمام", category: "شخصية" },
  { label: "أم كلثوم", category: "شخصية" },
  { label: "عبد الحليم حافظ", category: "شخصية" },
  { label: "محمد رمضان", category: "شخصية" },
  { label: "الأهرامات", category: "مكان" },
  { label: "برج القاهرة", category: "مكان" },
  { label: "خان الخليلي", category: "مكان" },
  { label: "قلعة صلاح الدين", category: "مكان" },
  { label: "كورنيش الإسكندرية", category: "مكان" },
  { label: "واحة سيوة", category: "مكان" },
  { label: "سانت كاترين", category: "مكان" },
  { label: "ميدان التحرير", category: "مكان" },
  { label: "كشري", category: "أكل" },
  { label: "فول وطعمية", category: "أكل" },
  { label: "ملوخية", category: "أكل" },
  { label: "فطير مشلتت", category: "أكل" },
  { label: "حواوشي", category: "أكل" },
  { label: "حمام محشي", category: "أكل" },
  { label: "أم علي", category: "أكل" },
  { label: "عرقسوس", category: "أكل" },
  { label: "زحمة الميكروباص", category: "موقف" },
  { label: "بائع الشاي في القهوة", category: "موقف" },
  { label: "فانوس رمضان", category: "موقف" },
  { label: "فرح شعبي", category: "موقف" },
  { label: "صلاة العيد", category: "موقف" },
  { label: "التوك توك", category: "موقف" },
  { label: "الكورس الخصوصي", category: "موقف" },
  { label: "المولد النبوي", category: "موقف" },
];

export const SILENT_ARAB = [
  { label: "باب الحارة", category: "مسلسل" },
  { label: "بقعة ضوء", category: "مسلسل" },
  { label: "مرايا", category: "مسلسل" },
  { label: "ضيعة ضايعة", category: "مسلسل" },
  { label: "الهيبة", category: "مسلسل" },
  { label: "الفصول الأربعة", category: "مسلسل" },
  { label: "زوارة خميس", category: "مسلسل" },
  { label: "درب الزلق", category: "مسلسل" },
  { label: "طاش ما طاش", category: "مسلسل" },
  { label: "سيلفي", category: "مسلسل" },
  { label: "شباب البومب", category: "مسلسل" },
  { label: "مسامير", category: "مسلسل" },
  { label: "جنة هلي", category: "مسلسل" },
  { label: "سنوات الضياع", category: "مسلسل" },
  { label: "عمر المختار", category: "فيلم" },
  { label: "الرسالة", category: "فيلم" },
  { label: "باب الشمس", category: "فيلم" },
  { label: "سكر بنات", category: "فيلم" },
  { label: "كراميل", category: "فيلم" },
  { label: "وهلأ لوين؟", category: "فيلم" },
  { label: "مناحي", category: "فيلم" },
  { label: "هوبال", category: "فيلم" },
  { label: "غوار الطوشة", category: "شخصية" },
  { label: "أبو شهاب", category: "شخصية" },
  { label: "جحا", category: "شخصية" },
  { label: "أبو زيد الهلالي", category: "شخصية" },
  { label: "عنترة بن شداد", category: "شخصية" },
  { label: "السندباد", category: "شخصية" },
  { label: "علاء الدين", category: "شخصية" },
  { label: "فيروز", category: "شخصية" },
  { label: "كاظم الساهر", category: "شخصية" },
  { label: "محمد عبده", category: "شخصية" },
  { label: "برج خليفة", category: "مكان" },
  { label: "البتراء", category: "مكان" },
  { label: "أبراج الكويت", category: "مكان" },
  { label: "البحر الميت", category: "مكان" },
  { label: "قلعة حلب", category: "مكان" },
  { label: "تدمر", category: "مكان" },
  { label: "الربع الخالي", category: "مكان" },
  { label: "سوق واقف", category: "مكان" },
  { label: "كبسة", category: "أكل" },
  { label: "مندي", category: "أكل" },
  { label: "منسف", category: "أكل" },
  { label: "شاورما", category: "أكل" },
  { label: "مسخن", category: "أكل" },
  { label: "كسكس", category: "أكل" },
  { label: "كنافة نابلسية", category: "أكل" },
  { label: "لقيمات", category: "أكل" },
  { label: "هريس", category: "أكل" },
  { label: "الدبكة", category: "موقف" },
  { label: "العرضة السعودية", category: "موقف" },
  { label: "القهوة العربية", category: "موقف" },
  { label: "التخييم في البر", category: "موقف" },
  { label: "سباق الهجن", category: "موقف" },
  { label: "القرقيعان", category: "موقف" },
  { label: "الصقارة", category: "موقف" },
];

const SILENT_SETS = { egyptian: SILENT_EGYPTIAN, arab: SILENT_ARAB };
const SILENT_INDEX = new Map(
  [...SILENT_EGYPTIAN, ...SILENT_ARAB].map((item) => [item.label, item.category]),
);

export const SILENT_CONTENT_SETS = [
  { value: "egyptian", label: "حاجات مصرية", hint: "أفلام ومسلسلات وشخصيات وأماكن مصرية مشهورة." },
  { value: "arab", label: "حاجات عربية", hint: "أشهر أعمال وشخصيات وأماكن وأكلات عربية (مش مصرية)." },
];

export function silentSetLabel(set) {
  return set === "arab" ? "عربي" : "مصري";
}

export function pickSilentOptions(count, set = "egyptian") {
  const pool = SILENT_SETS[set] || SILENT_EGYPTIAN;
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count).map((item) => item.label);
}

export function silentCategory(label) {
  return SILENT_INDEX.get(label) || "";
}