import { createFileRoute, Link } from "@tanstack/react-router";
import { Crown, Handshake, Home, Timer, Trophy } from "lucide-react";
import { getMatchShare } from "@/lib/share-fns";
import { formatClock } from "@/lib/answer-utils";
import ShareResultButton from "@/components/game/ShareResultButton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_site/share/$roomCode")({
  loader: ({ params }) => getMatchShare({ data: { code: String(params.roomCode || "") } }),
  head: () => ({
    meta: [
      { title: "بطاقة نتيجة مباراة | تحدي التفاهم" },
      { name: "description", content: "نتيجة مباراة من لعبة تحدي التفاهم: الفريقان والنقاط والفائز." },
    ],
  }),
  component: SharePage,
});

function SharePage() {
  const data = Route.useLoaderData();

  if (!data?.ok) {
    return (
      <main className="mx-auto max-w-lg px-5 pb-20 pt-16 text-center">
        <h1 className="text-2xl font-black">لا توجد بطاقة نتيجة</h1>
        <p className="mt-3 text-sm text-muted-foreground">{data?.error || "تحقّق من كود الغرفة وحاول مرة أخرى."}</p>
        <Button asChild className="mt-6 rounded-2xl font-extrabold">
          <Link to="/">
            <Home className="h-4 w-4" />
            الصفحة الرئيسية
          </Link>
        </Button>
      </main>
    );
  }

  const { card } = data;
  const winner = card.teams.find((team) => team.isWinner) || null;

  return (
    <main className="relative">
      <div className="aurora" aria-hidden="true" />
      <div className="relative mx-auto max-w-2xl px-5 pb-20 pt-12">
        <div className="relative overflow-hidden rounded-3xl border border-primary/30 bg-gradient-to-br from-violet-600/25 via-fuchsia-500/10 to-sky-500/20 p-7 text-center">
          <div className="absolute -top-16 start-1/2 h-40 w-40 -translate-x-1/2 rounded-full bg-primary/30 blur-3xl" />
          <div className="relative">
            {winner ? (
              <>
                <Crown className="mx-auto h-9 w-9 text-amber-300" />
                <p className="mt-3 text-xs font-bold text-foreground/70">الفريق الفائز</p>
                <h1 className="mt-1 text-3xl font-black">{winner.label}</h1>
                <p className="mt-2 text-sm text-muted-foreground">
                  {winner.correct} إجابة صحيحة · {formatClock(winner.time)}
                </p>
              </>
            ) : (
              <>
                <Handshake className="mx-auto h-9 w-9 text-secondary" />
                <h1 className="mt-3 text-3xl font-black">تعادل</h1>
                <p className="mt-2 text-sm text-muted-foreground">نفس عدد الإجابات وذات الوقت الإجمالي.</p>
              </>
            )}
            <p className="mt-4 text-[11px] font-bold text-muted-foreground">
              تحدي التفاهم · غرفة {card.code} · {card.rounds} جولات
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {card.teams.map((team) => (
            <div
              key={team.team}
              className={cn(
                "rounded-3xl border p-5",
                team.isWinner ? "border-primary/50 bg-primary/10" : "border-white/10 bg-white/[0.02]",
              )}
            >
              <div className="flex items-center justify-between">
                <p className="text-sm font-extrabold">{team.label}</p>
                {team.isWinner && <Trophy className="h-4 w-4 text-amber-300" />}
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground">{team.players}</p>
              <div className="mt-4 flex items-center gap-2 text-2xl font-black">
                <Timer className="h-5 w-5 text-primary" />
                {formatClock(team.time)}
              </div>
              <p className="mt-2 text-[11px] font-semibold text-muted-foreground">
                {team.correct} صحيحة · {team.wrong} خاطئة
              </p>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap gap-3">
          <ShareResultButton code={card.code} />
          <Button asChild size="lg" variant="outline" className="h-12 flex-1 rounded-2xl font-extrabold">
            <Link to="/">
              <Home className="h-4 w-4" />
              الصفحة الرئيسية
            </Link>
          </Button>
        </div>
      </div>
    </main>
  );
}