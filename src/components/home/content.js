import {
  Brain,
  Box,
  Calculator,
  KeyRound,
  ListOrdered,
  ScanSearch,
  SpellCheck,
  Users,
  Timer,
  Trophy,
} from "lucide-react";

export const challengeTypes = [
  {
    icon: ScanSearch,
    title: "اكتشاف المختلف",
    text: "صور متشابهة عند الجميع، ولاعب واحد فقط يرى شيئاً مختلفاً. من هو؟",
  },
  {
    icon: Calculator,
    title: "التحديات الرياضية",
    text: "أجزاء المعادلة موزّعة عليكم. لا أحد يستطيع الحل منفرداً.",
  },
  { icon: KeyRound, title: "فك الشفرات", text: "مورس وأرقام ورموز، والمفتاح مقسّم بين اللاعبين." },
  { icon: Box, title: "الأشكال الهندسية", text: "احسبوا المكعبات من زوايا مختلفة واجمعوا النتائج." },
  { icon: ListOrdered, title: "ترتيب العناصر", text: "رتّبوا العناصر حسب الحجم أو الطول أو السعر." },
  { icon: SpellCheck, title: "الحروف الناقصة", text: "كل لاعب يملك بعض الحروف، ومعاً تكتمل الكلمة." },
  { icon: Brain, title: "تحديات الذاكرة", text: "احفظوا معلوماتكم قبل أن تختفي، ثم جمعوها." },
];

export const steps = [
  {
    icon: Users,
    title: "أنشئوا غرفة",
    text: "منشئ الغرفة يختار حجم الفريق، ويحصل على كود من ٦ أرقام يشاركه مع أصدقائه.",
  },
  {
    icon: Timer,
    title: "وزّعوا الأدوار",
    text: "ينضم اللاعبون بالكود باسم مستعار، ويوزّعهم منشئ الغرفة على فريقين. كل لاعب يرى شاشته الخاصة فقط.",
  },
  {
    icon: Trophy,
    title: "تحدثوا واسبقوا الوقت",
    text: "المؤقت متزامن للجميع. الإجابة الخاطئة تضيف وقتاً جزائياً، وأسرع فريق يفوز.",
  },
];