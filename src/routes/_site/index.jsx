import { Link, createFileRoute } from "@tanstack/react-router";
import { ArrowLeft, CircleCheck, Clock3, MessageSquareText } from "lucide-react";
import Hero from "@/components/home/Hero";
import TopTeams from "@/components/home/TopTeams";
import { challengeTypes, steps } from "@/components/home/content";
import { Button } from "@/components/ui/button";
import { getLeaderboard } from "@/lib/game-fns";

export const Route = createFileRoute("/_site/")({
  loader: () => getLeaderboard({ data: { limit: 6 } }).catch(() => []),
  head: () => ({
    meta: [
      { title: "تحدي التفاهم | لعبة جماعية للتواصل السريع" },
      {
        name: "description",
        content: "لعبة عربية جماعية لفريقين تعتمد على التواصل اللفظي وسرعة البديهة. أنشئ غرفة وشارك الكود وابدأ التحدي.",
      },
    ],
  }),
  component: HomePage,
});

function HomePage() {
  const teams = Route.useLoaderData() ?? [];

  return (
    <main>
      <Hero />

      <section className="mx-auto max-w-6xl px-5 py-14">
        <div className="grid gap-4 sm:grid-cols-3">
          {steps.map((step, index) => (
            <div key={step.title} className="surface group rounded-3xl p-6 transition-transform hover:-translate-y-1">
              <div className="flex items-center justify-between">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-violet-500/25 to-sky-500/20 text-primary">
                  <step.icon className="h-5 w-5" />
                </span>
                <span className="text-3xl font-black text-white/10">{index + 1}</span>
              </div>
              <h3 className="mt-5 text-lg font-extrabold">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-10">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-3xl font-black">سبعة أنواع من التحديات</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              كل جولة تختبر مهارة مختلفة، لكن القاعدة واحدة: لا أحد يملك الإجابة كاملة.
            </p>
          </div>
          <Button asChild variant="outline" className="rounded-full">
            <Link to="/how-to-play">
              طريقة اللعب
              <ArrowLeft className="ms-2 h-4 w-4" />
            </Link>
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {challengeTypes.map((type) => (
            <div
              key={type.title}
              className="surface rounded-3xl p-5 transition-colors hover:border-primary/40"
            >
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/15 text-primary">
                <type.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-base font-extrabold">{type.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{type.text}</p>
            </div>
          ))}
          <div className="rounded-3xl border border-dashed border-primary/30 bg-primary/[0.06] p-5">
            <span className="grid h-10 w-10 place-items-center rounded-xl bg-primary/20 text-primary">
              <MessageSquareText className="h-5 w-5" />
            </span>
            <h3 className="mt-4 text-base font-extrabold">القاعدة الذهبية</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              لا يمكن لأي لاعب رؤية شاشة زميله. المعلومات تُنقل بالكلام فقط.
            </p>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 py-14">
        <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <TopTeams rows={teams} />
          <div className="surface flex flex-col justify-between rounded-3xl p-7">
            <div>
              <h3 className="text-2xl font-black">جاهز للتحدي؟</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                اجمع ٣ أو ٥ من أصدقائك، أنشئ غرفة، وشارك الكود. اللعبة تعمل على الهاتف والتابلت والكمبيوتر.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-foreground/85">
                {["مؤقت متزامن بين جميع اللاعبين", "جزاء زمني عند الإجابة الخاطئة", "إجابات صحيحة مخفية حتى نهاية الجولة"].map(
                  (item) => (
                    <li key={item} className="flex items-center gap-2">
                      <CircleCheck className="h-4 w-4 shrink-0 text-emerald-400" />
                      {item}
                    </li>
                  ),
                )}
              </ul>
            </div>
            <div className="mt-7 flex flex-wrap gap-3">
              <Button asChild className="rounded-2xl px-6 font-bold">
                <Link to="/create">إنشاء غرفة</Link>
              </Button>
              <Button asChild variant="outline" className="rounded-2xl px-6 font-bold">
                <Link to="/join">لديك كود؟</Link>
              </Button>
            </div>
            <p className="mt-4 flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <Clock3 className="h-3.5 w-3.5" />
              المباراة الواحدة تستغرق حوالي ١٠ دقائق
            </p>
          </div>
        </div>
      </section>
    </main>
  );
}