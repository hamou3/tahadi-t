import { Link } from "@tanstack/react-router";
import { Crown, Handshake, Home, RotateCcw, Timer, Trophy } from "lucide-react";
import { formatClock } from "@/lib/answer-utils";
import BotResults from "@/components/game/BotResults";
import SaboteurVote from "@/components/game/SaboteurVote";
import ShareResultButton from "@/components/game/ShareResultButton";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function ResultsView({ state, onRefresh }) {
  const { results, room } = state;
  if (!results) return null;

  const winner = results.winner;
  const teams = [...results.teams].sort((a, b) => {
    if (a.isWinner !== b.isWinner) return a.isWinner ? -1 : 1;
    return b.correct - a.correct || a.totalTime - b.totalTime;
  });

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-5 pb-24 pt-8">
      <div className="relative overflow-hidden rounded-3xl border border-primary/30 bg-gradient-to-br from-violet-600/25 via-fuchsia-500/10 to-sky-500/20 p-7 text-center">
        <div className="absolute -top-16 start-1/2 h-40 w-40 -translate-x-1/2 rounded-full bg-primary/30 blur-3xl" />
        <div className="relative">
          {winner ? (
            <>
              <Crown className="mx-auto h-9 w-9 text-amber-300" />
              <p className="mt-3 text-xs font-bold text-foreground/70">الفريق الفائز</p>
              <h1 className="mt-1 text-3xl font-black">{results.teams.find((t) => t.isWinner)?.label}</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                إجابات صحيحة: {results.teams.find((t) => t.isWinner)?.correct} · الوقت:{" "}
                {formatClock(results.teams.find((t) => t.isWinner)?.totalTime || 0)}
              </p>
            </>
          ) : (
            <>
              <Handshake className="mx-auto h-9 w-9 text-secondary" />
              <h1 className="mt-3 text-3xl font-black">تعادل</h1>
              <p className="mt-2 text-sm text-muted-foreground">نفس عدد الإجابات وذات الوقت الإجمالي.</p>
            </>
          )}
        </div>
      </div>

      <SaboteurVote
        saboteur={state.saboteur}
        roomId={room.id}
        myUserId={state.me?.userId}
        onRefresh={onRefresh}
      />

      <div className="grid gap-3 sm:grid-cols-2">
        {teams.map((team) => (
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
            <p className="mt-1 text-[11px] text-muted-foreground">{team.playerNames}</p>
            <div className="mt-4 flex items-center gap-2 text-2xl font-black text-foreground">
              <Timer className="h-5 w-5 text-primary" />
              {formatClock(team.totalTime)}
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center text-[11px]">
              <div className="rounded-xl bg-emerald-500/10 py-2">
                <p className="text-sm font-extrabold text-emerald-300">{team.correct}</p>
                <p className="text-muted-foreground">صحيحة</p>
              </div>
              <div className="rounded-xl bg-rose-500/10 py-2">
                <p className="text-sm font-extrabold text-rose-300">{team.wrong}</p>
                <p className="text-muted-foreground">خاطئة</p>
              </div>
              <div className="rounded-xl bg-amber-400/10 py-2">
                <p className="text-sm font-extrabold text-amber-300">{team.penalty}</p>
                <p className="text-muted-foreground">ثوانٍ جزاء</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <BotResults bots={results.bots} />

      {results.roundsDetail?.length > 0 && (
        <div className="surface overflow-hidden rounded-3xl">
          <div className="border-b border-white/5 px-5 py-4">
            <h2 className="text-sm font-extrabold">ملخص الجولات</h2>
            <p className="mt-0.5 text-[11px] text-muted-foreground">نتيجة كل جولة وزمن الحل لكل فريق</p>
          </div>
          <ul className="divide-y divide-white/5">
            {results.roundsDetail.map((row) => (
              <li key={row.index} className="px-5 py-3">
                <p className="text-sm font-bold">
                  جولة {row.index + 1} · {row.title}
                </p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {row.teams.map((team) => (
                    <div
                      key={team.team}
                      className={cn(
                        "rounded-xl px-3 py-2",
                        team.solved ? "bg-emerald-500/10" : "bg-rose-500/10",
                      )}
                    >
                      <p className={cn("text-[11px] font-extrabold", team.solved ? "text-emerald-300" : "text-rose-300")}>
                        {results.teams.find((entry) => entry.team === team.team)?.label || "فريق"}
                      </p>
                      <p className="mt-0.5 text-[10px] font-semibold text-muted-foreground">
                        {team.solved ? `حلّت في ${formatClock(team.time || 0)}` : "لم تحل"} · أخطاء {team.wrong}
                      </p>
                    </div>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="surface overflow-hidden rounded-3xl">
        <div className="border-b border-white/5 px-5 py-4">
          <h2 className="text-sm font-extrabold">ترتيب اللاعبين</h2>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {results.rounds} جولات · الغرفة {room.code}
          </p>
        </div>
        <ul className="divide-y divide-white/5">
          {results.players.map((player, index) => (
            <li key={`${player.name}-${index}`} className="flex items-center gap-3 px-5 py-3">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-white/5 text-xs font-extrabold">
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold">{player.name}</p>
                <p className="text-[10px] text-muted-foreground">{player.teamLabel}</p>
              </div>
              <div className="text-end text-[11px]">
                <p className="font-extrabold text-emerald-300">{player.correct} صحيحة</p>
                <p className="text-muted-foreground">
                  {player.wrong} خاطئة · {formatClock(player.time)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button asChild size="lg" className="h-12 flex-1 rounded-2xl font-extrabold">
          <Link to="/create">
            <RotateCcw className="h-4 w-4" />
            مباراة جديدة
          </Link>
        </Button>
        <ShareResultButton code={room.code} />
        <Button asChild size="lg" variant="outline" className="h-12 flex-1 rounded-2xl font-extrabold">
          <Link to="/">
            <Home className="h-4 w-4" />
            الصفحة الرئيسية
          </Link>
        </Button>
      </div>
    </div>
  );
}