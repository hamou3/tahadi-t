import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Eye, Gavel, Loader2, SkipForward, TimerReset } from "lucide-react";
import { advanceRound } from "@/lib/game-fns";
import { refereeEndRound } from "@/lib/referee-fns";
import Timer from "@/components/game/Timer";
import { challengeLabel } from "@/components/game/labels";
import { Button } from "@/components/ui/button";
import { Image } from "@/components/ui/image";
import { cn } from "@/lib/utils";

function clockLabel(value) {
  if (!value) return "";
  return new Date(value).toLocaleTimeString("ar-EG", {
    timeZone: "Africa/Cairo",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function RefereeView({ state, roomId, offsetMs, onRefresh }) {
  const referee = state.referee;
  const round = referee?.round;
  const endRound = useServerFn(refereeEndRound);
  const advance = useServerFn(advanceRound);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function handleExpire() {
    if (!round) return;
    await advance({ data: { roomId, expectedRound: round.index } }).catch(() => null);
    await onRefresh();
  }

  async function handleEnd() {
    if (!round || busy) return;
    setBusy(true);
    setMessage("");
    try {
      const result = await endRound({ data: { roomId, expectedRound: round.index } });
      if (!result?.ok) setMessage(result?.error || "تعذّر إنهاء الجولة.");
      await onRefresh();
    } catch {
      setMessage("تعذّر الاتصال بالخادم. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  if (!referee || !round) {
    return (
      <div className="mx-auto max-w-2xl px-5 py-16 text-center text-sm text-muted-foreground">
        جارٍ تحضير الجولة…
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 px-5 pb-24 pt-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-[11px] font-extrabold text-amber-300">
            <Gavel className="h-4 w-4" />
            شاشة الحكم
          </p>
          <h1 className="mt-1 text-xl font-black">{round.title}</h1>
          <p className="mt-1 text-[11px] font-bold text-muted-foreground">
            الجولة {round.index + 1} من {round.total} · {challengeLabel(round.type)}
          </p>
        </div>
        {round.timerMode === "open" ? (
          <span className="flex items-center gap-1.5 rounded-2xl bg-white/5 px-4 py-2 text-[11px] font-extrabold text-foreground/70">
            <TimerReset className="h-3.5 w-3.5" />
            بدون مؤقت
          </span>
        ) : (
          <Timer endsAt={round.endsAt} offsetMs={offsetMs} onExpire={handleExpire} />
        )}
      </div>

      <div className="surface rounded-3xl p-5">
        <p className="text-sm font-bold leading-relaxed text-foreground/90">{round.prompt}</p>

        <div className="mt-4 rounded-2xl border border-emerald-400/30 bg-emerald-400/10 px-4 py-3">
          <p className="flex items-center gap-1.5 text-[10px] font-extrabold text-emerald-300">
            <Eye className="h-3.5 w-3.5" />
            الإجابة الصحيحة (تظهر لك وحدك)
          </p>
          <p className="mt-1 text-lg font-black text-emerald-200">{round.answer || "غير محددة"}</p>
          {round.note ? <p className="mt-1 text-[11px] text-emerald-200/70">{round.note}</p> : null}
        </div>

        {round.pieces.length ? (
          <div className="mt-4 border-t border-white/5 pt-4">
            <p className="text-[11px] font-extrabold text-muted-foreground">المعلومات الموزعة على اللاعبين</p>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2">
              {round.pieces.map((piece) => (
                <li key={piece.slot} className="rounded-2xl bg-black/30 px-3 py-2">
                  <p className="text-[10px] font-bold text-primary">اللاعب {piece.slot}</p>
                  {round.pieceType === "image" && /^https?:\/\//.test(piece.text) ? (
                    <Image
                      src={piece.text}
                      alt={`معلومة اللاعب ${piece.slot}`}
                      className="mt-2 h-28 w-full rounded-xl"
                      fittingType="fit"
                    />
                  ) : (
                    <p className="mt-1 text-xs font-semibold leading-relaxed text-foreground/85">{piece.text}</p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/5 pt-4 text-center">
          <div>
            <p className="text-sm font-extrabold">{round.maxAttempts}</p>
            <p className="text-[10px] text-muted-foreground">محاولات لكل فريق</p>
          </div>
          <div>
            <p className="text-sm font-extrabold text-amber-300">{round.penaltySec}</p>
            <p className="text-[10px] text-muted-foreground">جزاء الخطأ (ثانية)</p>
          </div>
          <div>
            <p className="text-sm font-extrabold text-foreground/80">{round.durationSec}</p>
            <p className="text-[10px] text-muted-foreground">مدة الجولة (ثانية)</p>
          </div>
        </div>
      </div>

      <Button
        type="button"
        variant="outline"
        onClick={handleEnd}
        disabled={busy}
        className="w-full rounded-2xl border-amber-400/30 text-xs font-extrabold text-amber-200"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <SkipForward className="h-4 w-4" />}
        إنهاء الجولة والانتقال إلى التالية
      </Button>

      {message ? (
        <p className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs font-bold text-rose-300">
          {message}
        </p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {referee.teams.map((team) => (
          <div
            key={team.team}
            className={cn(
              "rounded-3xl border p-4",
              team.team === "A" ? "border-primary/25 bg-primary/[0.06]" : "border-secondary/25 bg-secondary/[0.06]",
            )}
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-extrabold">{team.label}</p>
              <span
                className={cn(
                  "rounded-full px-2.5 py-1 text-[10px] font-extrabold",
                  team.solved ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-400/15 text-amber-300",
                )}
              >
                {team.solved ? `حلّ في ${team.solveTime} ث` : "يحاول"}
              </span>
            </div>
            <ul className="mt-3 space-y-1.5">
              {team.players.map((player) => (
                <li key={player.id} className="flex items-center justify-between gap-2 rounded-xl bg-black/30 px-2.5 py-1.5">
                  <span className="truncate text-xs font-bold text-foreground/90">
                    {player.slot}. {player.name}
                    {player.isCaptain ? " (قائد)" : ""}
                  </span>
                  {player.isBot ? <span className="text-[9px] font-bold text-primary/70">منافس افتراضي</span> : null}
                </li>
              ))}
            </ul>
            <div className="mt-3 grid grid-cols-3 gap-1 text-center">
              <div>
                <p className="text-xs font-extrabold">{team.correctCount}</p>
                <p className="text-[9px] text-muted-foreground">جولات محلولة</p>
              </div>
              <div>
                <p className="text-xs font-extrabold text-rose-300">{team.wrong}</p>
                <p className="text-[9px] text-muted-foreground">أخطاء الجولة</p>
              </div>
              <div>
                <p className="text-xs font-extrabold text-amber-300">{team.penalty}</p>
                <p className="text-[9px] text-muted-foreground">جزاء الجولة</p>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="surface rounded-3xl p-5">
        <p className="text-sm font-extrabold">إجابات هذه الجولة</p>
        {referee.submissions.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">لم يرسل أي فريق إجابة بعد.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {referee.submissions.map((entry) => (
              <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/30 px-3 py-2">
                <span className="min-w-0">
                  <span className="block truncate text-xs font-bold text-foreground/90">{entry.playerName}</span>
                  <span className="text-[10px] text-muted-foreground">
                    {entry.teamLabel} · {entry.answer}
                  </span>
                </span>
                <span className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-muted-foreground">{entry.elapsed} ث</span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-extrabold",
                      entry.correct ? "bg-emerald-500/15 text-emerald-300" : "bg-rose-500/15 text-rose-300",
                    )}
                  >
                    {entry.correct ? "صحيحة" : "خاطئة"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="surface rounded-3xl p-5">
        <p className="text-sm font-extrabold">سجل أحداث المباراة</p>
        {referee.events.length === 0 ? (
          <p className="mt-2 text-xs text-muted-foreground">لا توجد أحداث مسجّلة بعد.</p>
        ) : (
          <ul className="mt-3 max-h-72 space-y-1.5 overflow-y-auto pe-1">
            {referee.events.map((event) => (
              <li key={event.id} className="flex items-start gap-2 rounded-xl bg-black/30 px-3 py-2">
                <span className="shrink-0 text-[10px] font-bold text-muted-foreground">{clockLabel(event.at)}</span>
                <span className="text-[11px] font-semibold leading-relaxed text-foreground/85">{event.message}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}