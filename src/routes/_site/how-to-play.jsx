import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, CircleAlert, Lightbulb, Trophy } from "lucide-react";
import { challengeTypes } from "@/components/home/content";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_site/how-to-play")({
  head: () => ({
    meta: [
      { title: "طريقة اللعب | تحدي التفاهم" },
      { name: "description", content: "قواعد لعبة تحدي التفاهم: كيف تنشئ غرفة، كيف تنضم، وكيف يفوز فريقك." },
    ],
  }),
  component: HowToPlayPage,
});

const rules = [
  {
    title: "١. تكوين الفريقين",
    text: "الغرفة تضم فريقين، كل فريق من لاعبين أو ثلاثة. منشئ الغرفة يوزّع اللاعبين بنفسه أو بزر التوزيع العشوائي، ويختار قائداً لكل فريق، ولا تبدأ المباراة إلا باكتمال العدد وتوازن الفريقين.",
  },
  {
    title: "٢. شاشة خاصة لكل لاعب",
    text: "بعد بدء الجولة يظهر لكل لاعب على هاتفه جزء مختلف من اللغز. لا يستطيع أي لاعب رؤية شاشة زميله أو شاشة الفريق المنافس.",
  },
  {
    title: "٣. التواصل هو السلاح",
    text: "المعلومة لا تنتقل بين اللاعبين إلا بالكلام. صفوا ما ترونه بسرعة ودقة، لأن الوقت يعمل ضدكم.",
  },
  {
    title: "٤. المؤقت والجزاء",
    text: "المؤقت يبدأ في نفس اللحظة عند جميع اللاعبين. كل إجابة خاطئة تضيف وقتاً جزائياً إلى زمن فريقكم، والإجابة الصحيحة تُغلق الجولة لفريقكم.",
  },
  {
    title: "٥. الفوز",
    text: "بعد انتهاء الجولات يُحسب لكل فريق: عدد الإجابات الصحيحة، عدد الأخطاء، والوقت الإجمالي. الفريق الأكثر إجابات صحيحة والأقل وقتاً هو الفائز.",
  },
];

function HowToPlayPage() {
  return (
    <main className="relative">
      <div className="aurora" aria-hidden="true" />
      <div className="relative mx-auto max-w-4xl px-5 pb-20 pt-12">
        <h1 className="text-4xl font-black sm:text-5xl">
          طريقة <span className="text-gradient">اللعب</span>
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground">
          تحدي التفاهم لعبة جماعية لفريقين، الهدف فيها ليس المعرفة وحدها بل القدرة على شرح ما تراه بسرعة كافية ليفهمك
          زملاؤك قبل انتهاء الوقت.
        </p>

        <div className="mt-10 space-y-4">
          {rules.map((rule) => (
            <div key={rule.title} className="surface rounded-3xl p-6">
              <h2 className="text-lg font-extrabold text-foreground">{rule.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{rule.text}</p>
            </div>
          ))}
        </div>

        <h2 className="mt-14 text-2xl font-black">أنواع التحديات</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {challengeTypes.map((type) => (
            <div key={type.title} className="flex items-start gap-3 rounded-2xl border border-white/8 bg-white/[0.03] p-4">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/15 text-primary">
                <type.icon className="h-4.5 w-4.5" />
              </span>
              <div>
                <p className="text-sm font-extrabold">{type.title}</p>
                <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{type.text}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-10 grid gap-3 sm:grid-cols-2">
          <div className="rounded-3xl border border-amber-400/20 bg-amber-400/[0.07] p-5">
            <Lightbulb className="h-5 w-5 text-amber-300" />
            <p className="mt-3 text-sm font-extrabold">نصيحة للفوز</p>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              اتفقوا على ترتيب سريع للكلام: كل لاعب يقرأ معلوماته بالترتيب، ثم يبدأ التحليل معاً. الفوضى تضيّع الثواني.
            </p>
          </div>
          <div className="rounded-3xl border border-rose-400/20 bg-rose-400/[0.06] p-5">
            <CircleAlert className="h-5 w-5 text-rose-300" />
            <p className="mt-3 text-sm font-extrabold">تنبيه</p>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              الإجابات الصحيحة تبقى مخفية عن جميع اللاعبين حتى انتهاء التحدي، ولا يمكن استرجاع الوقت المفقود.
            </p>
          </div>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-primary/25 bg-primary/[0.08] p-6">
          <div className="flex items-center gap-3">
            <Trophy className="h-6 w-6 text-primary" />
            <p className="text-base font-extrabold">جاهزون؟ أنشئوا الغرفة الآن</p>
          </div>
          <div className="flex gap-2">
            <Button asChild className="rounded-2xl px-6 font-bold">
              <Link to="/create">
                إنشاء غرفة
                <ArrowLeft className="ms-2 h-4 w-4" />
              </Link>
            </Button>
            <Button asChild variant="outline" className="rounded-2xl px-6 font-bold">
              <Link to="/join">الانضمام</Link>
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}