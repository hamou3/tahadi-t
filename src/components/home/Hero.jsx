import { Link } from "@tanstack/react-router";
import { ArrowLeft, Radio, Sparkles, Timer, Users } from "lucide-react";
import { Button } from "@/components/ui/button";

function Stat({ value, label }) {
  return (
    <div className="flex flex-col">
      <span className="text-2xl font-extrabold text-foreground">{value}</span>
      <span className="text-xs font-medium text-muted-foreground">{label}</span>
    </div>
  );
}

export default function Hero() {
  return (
    <section className="relative">
      <div className="aurora" aria-hidden="true" />
      <div className="relative mx-auto max-w-6xl px-5 pb-16 pt-12 sm:pt-16 lg:pb-24">
        <div className="grid items-center gap-12 lg:grid-cols-[1.02fr_0.98fr]">
          <div className="animate-rise">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-4 py-1.5 text-xs font-bold text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              لعبة جماعية · فريقان · من ٤ إلى ٦ لاعبين
            </span>

            <h1 className="mt-6 text-[2.6rem] font-black leading-[1.12] sm:text-6xl">
              تحدّي <span className="text-gradient">التفاهم</span>
            </h1>

            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground sm:text-lg">
              كل لاعب يرى جزءاً مختلفاً من اللغز، ولا أحد يملك الحل وحده. تحدثوا، وتبادلوا المعلومات، واسبقوا الفريق
              الآخر بالوقت. لعبة تعتمد على سرعة البديهة والتعاون الحقيقي.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg" className="glow-primary rounded-2xl px-7 text-base font-bold">
                <Link to="/create">
                  إنشاء غرفة جديدة
                  <ArrowLeft className="ms-2 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="secondary" className="rounded-2xl px-7 text-base font-bold">
                <Link to="/join">الانضمام إلى غرفة</Link>
              </Button>
              <Button asChild size="lg" variant="ghost" className="rounded-2xl px-6 text-base font-bold">
                <Link to="/how-to-play">طريقة اللعب</Link>
              </Button>
            </div>

            <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4">
              <Stat value="٧" label="أنواع تحديات" />
              <span className="h-8 w-px bg-white/10" />
              <Stat value="٢" label="فريقان متنافسان" />
              <span className="h-8 w-px bg-white/10" />
              <Stat value="٦" label="جولات لكل مباراة" />
            </div>
          </div>

          <MockBoard />
        </div>
      </div>
    </section>
  );
}

function MockBoard() {
  return (
    <div className="relative mx-auto w-full max-w-md animate-rise lg:max-w-none">
      <div className="absolute -inset-6 -z-10 rounded-[2.5rem] bg-gradient-to-br from-violet-600/25 via-fuchsia-500/10 to-sky-500/25 blur-2xl" />
      <div className="surface animate-float-slow rounded-[1.75rem] p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground">
            <Radio className="h-3.5 w-3.5 text-emerald-400" />
            غرفة ٤٨٢١٩٣
          </div>
          <div className="flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-sm font-extrabold text-primary">
            <Timer className="h-4 w-4" />
            ٠٥٤
          </div>
        </div>

        <div className="mt-4 rounded-2xl border border-white/10 bg-black/30 p-4">
          <p className="text-[11px] font-bold text-secondary">الجولة ٣ · فك الشفرات</p>
          <p className="mt-2 text-sm font-semibold leading-relaxed text-foreground/90">
            كل لاعب يملك جزءاً من المفتاح. اجمعوا الرموز وفكّوا الشفرة المطلوبة.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {["★ = ٣", "♦ = ٧", "● = ٥"].map((chip) => (
              <span key={chip} className="rounded-lg bg-white/5 px-2.5 py-1 text-xs font-bold text-foreground/80">
                {chip}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-4 space-y-2">
          <TeamRow name="الفريق البنفسجي" players={3} tone="violet" solved />
          <TeamRow name="الفريق الأزرق" players={3} tone="sky" />
        </div>

        <div className="mt-4 flex items-center justify-between rounded-2xl bg-white/[0.03] px-4 py-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <Users className="h-3.5 w-3.5" />
            ٦ لاعبين متصلين
          </span>
          <span className="font-bold text-foreground/70">المزامنة لحظية</span>
        </div>
      </div>

      <div className="surface animate-float-slower absolute -bottom-8 -start-4 hidden w-44 rounded-2xl p-3 sm:block">
        <p className="text-[11px] font-bold text-muted-foreground">جزاء الإجابة الخاطئة</p>
        <p className="mt-1 text-lg font-extrabold text-destructive">+١٥ ثانية</p>
      </div>
    </div>
  );
}

function TeamRow({ name, players, tone, solved }) {
  const dot = tone === "violet" ? "bg-violet-400" : "bg-sky-400";
  return (
    <div className="flex items-center justify-between rounded-xl border border-white/5 bg-white/[0.02] px-3 py-2.5">
      <div className="flex items-center gap-2">
        <span className={`h-2 w-2 rounded-full ${dot}`} />
        <span className="text-sm font-bold text-foreground/90">{name}</span>
        <span className="text-[11px] text-muted-foreground">{players} لاعبين</span>
      </div>
      {solved ? (
        <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold text-emerald-400">حلّ</span>
      ) : (
        <span className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] font-bold text-muted-foreground">يحاول</span>
      )}
    </div>
  );
}