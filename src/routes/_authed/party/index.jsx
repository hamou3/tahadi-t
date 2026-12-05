import { Link, createFileRoute } from "@tanstack/react-router";
import { KeyRound, Sparkles, Trophy } from "lucide-react";
import ModeCard from "@/components/party/ModeCard";
import { PARTY_MODES } from "@/components/party/mode-meta";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authed/party/")({
  head: () => ({ meta: [{ title: "ألعاب الحفلة | تحدي التفاهم" }] }),
  component: PartyHubPage,
});

function PartyHubPage() {
  return (
    <main className="mx-auto max-w-5xl px-5 pb-24 pt-10">
      <div className="relative overflow-hidden rounded-[32px] border border-white/10 bg-white/[0.02] px-6 py-9 sm:px-10">
        <div className="aurora opacity-70" />
        <div className="relative">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-3 py-1 text-[11px] font-extrabold text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            جديد
          </span>
          <h1 className="mt-4 text-3xl font-black leading-tight sm:text-4xl">
            ألعاب حفلة <span className="text-gradient">سريعة ومضحكة</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted-foreground">
            مش محتاج تحضير ولا قواعد معقدة. اختار اللعبة، ابعت الكود لأصحابك، وابدأوا في أقل من دقيقة.
          </p>
          <div className="mt-6 flex flex-wrap gap-2.5">
            <Button asChild className="rounded-2xl px-5 font-extrabold glow-primary">
              <Link to="/party/new/draw">ابدأ خربشة</Link>
            </Button>
            <Button asChild variant="outline" className="rounded-2xl px-5 font-extrabold">
              <Link to="/party/join">
                <KeyRound className="h-4 w-4" />
                عندي كود
              </Link>
            </Button>
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        {Object.entries(PARTY_MODES).map(([key, meta]) => (
          <ModeCard
            key={key}
            icon={meta.icon}
            accent={meta.accent}
            title={meta.title}
            tagline={meta.tagline}
            text={meta.text}
            tags={meta.tags}
            to={meta.to || `/party/new/${key}`}
          />
        ))}
      </div>

      <div className="mt-6 rounded-[28px] border border-white/10 bg-white/[0.02] p-6">
        <h2 className="text-lg font-black">على جهاز واحد</h2>
        <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
          قعدة من غير نت ولا كودات: موبايل واحد يلف على الكل، وكل لاعب بياخد الجهاز في دوره — والنقاط بتتحسب لوحدها.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {Object.entries(PARTY_MODES)
            .filter(([, meta]) => !meta.onlineOnly)
            .map(([key, meta]) => (
              <Button asChild key={key} variant="outline" className="rounded-full px-4 text-[11px] font-extrabold">
                <Link to="/party/local/$mode" params={{ mode: key }}>
                  {meta.title}
                </Link>
              </Button>
            ))}
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-[1.4fr_1fr]">
        <div className="surface rounded-[28px] p-6">
          <h2 className="text-lg font-black">تحدي التفاهم الكلاسيكي</h2>
          <p className="mt-2 text-[13px] leading-relaxed text-muted-foreground">
            التحديات الأصلية: ألغاز، حروف ناقصة، أرقام وذاكرة — مع القدرات الخاصة والمخرب السري ووضع الحكم.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button asChild variant="secondary" className="rounded-2xl px-5 font-extrabold">
              <Link to="/create">إنشاء غرفة كلاسيكية</Link>
            </Button>
            <Button asChild variant="ghost" className="rounded-2xl px-4 font-bold text-muted-foreground">
              <Link to="/join">انضمام بكود</Link>
            </Button>
          </div>
        </div>
        <div className="rounded-[28px] border border-dashed border-white/15 bg-white/[0.02] p-6">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-400/15 text-amber-200">
            <Trophy className="h-5 w-5" />
          </span>
          <p className="mt-4 text-sm font-extrabold">تختار نظام الفرق في كل لعبة</p>
          <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
            يا إما تكمّل بنفس فرق غرفة الانتظار الحالية، يا إما غرفة مستقلة بيوزّع اللاعبين فيها تلقائياً.
          </p>
        </div>
      </div>
    </main>
  );
}