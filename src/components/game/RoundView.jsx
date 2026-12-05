import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, LogOut, SkipForward, Swords, TriangleAlert, Users } from "lucide-react";
import { advanceRound, endRoundByHost, submitAnswer, usePower } from "@/lib/game-fns";
import { Button } from "@/components/ui/button";
import { useSabotage } from "@/lib/saboteur-fns";
import SaboteurPanel from "@/components/game/SaboteurPanel";
import { runBots } from "@/lib/bot-fns";
import Timer from "@/components/game/Timer";
import PieceCard from "@/components/game/PieceCard";
import PowerPanel from "@/components/game/PowerPanel";
import AnswerPanel from "@/components/game/AnswerPanel";
import BotActivity from "@/components/game/BotActivity";
import { challengeLabel } from "@/components/game/labels";
import { cn } from "@/lib/utils";

export default function RoundView({ state, roomId, offsetMs, onRefresh, onLeave }) {
  const { room, round, me, team, opponent } = state;
  const advance = useServerFn(advanceRound);
  const endRound = useServerFn(endRoundByHost);
  const submit = useServerFn(submitAnswer);
  const planBots = useServerFn(runBots);
  const spendPower = useServerFn(usePower);
  const sabotage = useServerFn(useSabotage);
  const [busy, setBusy] = useState(false);
  const [endBusy, setEndBusy] = useState(false);
  const [powerBusy, setPowerBusy] = useState(false);
  const [powerMessage, setPowerMessage] = useState("");
  const [sabotageBusy, setSabotageBusy] = useState(false);
  const [sabotageMessage, setSabotageMessage] = useState("");
  const [feedback, setFeedback] = useState(null);
  const advancing = useRef(false);
  const roundRef = useRef(round);

  useEffect(() => {
    roundRef.current = round;
  }, [round]);

  useEffect(() => {
    setFeedback(null);
  }, [round?.index]);

  // المنافسون الافتراضيون يبدأون التفكير مع بداية الجولة، والإعادة تغطي تعثر الاتصال.
  // الدالة تُقرأ من مرجع حتى لا تتكرر كل تحديث للشاشة فيتحول الطلب إلى حلقة.
  const planBotsRef = useRef(planBots);
  useEffect(() => {
    planBotsRef.current = planBots;
  }, [planBots]);

  useEffect(() => {
    if (!round) return undefined;
    let stopped = false;
    const kick = () => {
      if (!stopped) planBotsRef.current({ data: { roomId } }).catch(() => null);
    };
    kick();
    const id = setInterval(kick, 15000);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [roomId, round?.index]);

  // الدالتان تُقرآن من مرجع حتى يبقى معالج انتهاء الوقت ثابتاً ولا يُعاد ضبط مؤقّت الإعادة مع كل تحديث.
  const advanceRef = useRef(advance);
  const refreshRef = useRef(onRefresh);
  useEffect(() => {
    advanceRef.current = advance;
    refreshRef.current = onRefresh;
  }, [advance, onRefresh]);

  // عند انتهاء الوقت نطلب من الخادم إغلاق الجولة. المؤقت يعيد الطلب كل ٦ ثوانٍ
  // حتى تُغلق الجولة فعلاً، فلا تتوقف المباراة عند تعثّر الشبكة.
  const handleExpire = useCallback(async () => {
    const current = roundRef.current;
    if (!current || advancing.current) return;
    advancing.current = true;
    try {
      await advanceRef.current({ data: { roomId, expectedRound: current.index } }).catch(() => null);
      await refreshRef.current();
    } finally {
      advancing.current = false;
    }
  }, [roomId]);

  // بعد حلّ الجولة تُغلق فوراً بدل انتظار المؤقت. لاعب واحد فقط من الفريق يرسل الطلب
  // حتى لا تتقدّم الجولة مرتين لو أرسل أكثر من لاعب في نفس اللحظة.
  const solvedDriver = (state.players || [])
    .filter((player) => player.team === me?.team && !player.isBot && player.online)
    .sort((a, b) => (a.id < b.id ? -1 : 1))[0];
  const drivesAdvance = !!solvedDriver?.isMe;

  useEffect(() => {
    if (!round || !team?.solved || !drivesAdvance) return undefined;
    let stopped = false;
    const tick = () => {
      const current = roundRef.current;
      if (stopped || !current || advancing.current) return;
      advancing.current = true;
      advanceRef.current({ data: { roomId, expectedRound: current.index } })
        .catch(() => null)
        .finally(() => {
          advancing.current = false;
          if (!stopped) refreshRef.current?.();
        });
    };
    tick();
    const id = setInterval(tick, 3000);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [roomId, round?.index, team?.solved, drivesAdvance]);

  async function handleEndRound() {
    const current = roundRef.current;
    if (!current || endBusy) return;
    setEndBusy(true);
    try {
      const result = await endRound({ data: { roomId, expectedRound: current.index } });
      if (!result?.ok) setFeedback({ error: result?.error || "تعذّر إنهاء الجولة." });
      await onRefresh();
    } catch {
      setFeedback({ error: "تعذّر الاتصال بالخادم. حاول مرة أخرى." });
    } finally {
      setEndBusy(false);
    }
  }

  async function handleAnswer(answer) {
    if (!round || busy) return;
    setBusy(true);
    try {
      const result = await submit({ data: { roomId, roundIndex: round.index, answer } });
      if (!result?.ok) {
        setFeedback({ error: result?.error || "تعذّر إرسال الإجابة." });
      } else if (result.correct) {
        setFeedback({ correct: true });
      } else {
        setFeedback({ correct: false, penalty: result.penalty });
      }
      await onRefresh();
    } catch {
      setFeedback({ error: "تعذّر الاتصال بالخادم. حاول مرة أخرى." });
    } finally {
      setBusy(false);
    }
  }

  async function handlePower(power) {
    if (powerBusy) return;
    setPowerBusy(true);
    setPowerMessage("");
    try {
      const result = await spendPower({ data: { roomId, power } });
      if (!result?.ok) setPowerMessage(result?.error || "تعذّر استخدام القدرة.");
      await onRefresh();
    } catch {
      setPowerMessage("تعذّر الاتصال بالخادم. حاول مرة أخرى.");
    } finally {
      setPowerBusy(false);
    }
  }

  async function handleSabotage(targetPlayerId) {
    if (sabotageBusy) return;
    setSabotageBusy(true);
    setSabotageMessage("");
    try {
      const result = await sabotage({ data: { roomId, targetPlayerId } });
      if (!result?.ok) setSabotageMessage(result?.error || "تعذّر تنفيذ التخريب.");
      await onRefresh();
    } catch {
      setSabotageMessage("تعذّر الاتصال بالخادم. حاول مرة أخرى.");
    } finally {
      setSabotageBusy(false);
    }
  }

  if (!round) {
    return <div className="mx-auto max-w-2xl px-5 py-16 text-center text-sm text-muted-foreground">جارٍ تحضير الجولة…</div>;
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-5 pb-24 pt-6">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="text-[11px] font-bold text-muted-foreground">
            الجولة {round.index + 1} من {round.total}
          </p>
          <h1 className="mt-0.5 text-xl font-black">{round.title}</h1>
        </div>
        <div className="flex items-center gap-2">
          {round.timerMode === "open" ? (
            <span className="rounded-2xl bg-white/5 px-4 py-2 text-[11px] font-extrabold text-foreground/70">
              بدون مؤقت
            </span>
          ) : (
            <Timer endsAt={round.endsAt} offsetMs={offsetMs} onExpire={handleExpire} />
          )}
          {onLeave ? (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onLeave}
              aria-label="الخروج من الغرفة"
              className="h-9 w-9 shrink-0 rounded-full text-muted-foreground"
            >
              <LogOut className="h-4 w-4" />
            </Button>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
        <span className="rounded-full bg-primary/15 px-3 py-1 text-primary">{challengeLabel(round.type)}</span>
        <span className="rounded-full bg-white/5 px-3 py-1 text-foreground/75">جزاء الخطأ {round.penaltySec} ثانية</span>
        {round.responderName ? (
          <span className="rounded-full bg-amber-400/15 px-3 py-1 text-amber-200">الإجابة: {round.responderName}</span>
        ) : null}
        {round.maxAttempts ? (
          <span className="rounded-full bg-white/5 px-3 py-1 text-foreground/75">
            المحاولات {round.attemptsLeft}/{round.maxAttempts}
          </span>
        ) : null}
        <span
          className={cn(
            "rounded-full px-3 py-1",
            team.solved ? "bg-emerald-500/15 text-emerald-300" : "bg-amber-400/15 text-amber-300",
          )}
        >
          {team.solved ? "فريقكم حلّ الجولة" : "فريقكم يحاول"}
        </span>
      </div>

      <div className="surface rounded-3xl p-5">
        <p className="text-sm font-bold leading-relaxed text-foreground/90">{round.prompt}</p>
        <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/5 pt-4 text-center">
          <div>
            <p className="text-lg font-extrabold text-foreground">{team.correctCount}</p>
            <p className="text-[10px] text-muted-foreground">إجابات صحيحة</p>
          </div>
          <div>
            <p className="text-lg font-extrabold text-rose-300">{team.wrongCount}</p>
            <p className="text-[10px] text-muted-foreground">أخطاء</p>
          </div>
          <div>
            <p className="text-lg font-extrabold text-amber-300">{team.roundPenalty}</p>
            <p className="text-[10px] text-muted-foreground">جزاء هذه الجولة</p>
          </div>
        </div>
      </div>

      {round.canEndRound && !team.solved ? (
        <Button
          type="button"
          variant="outline"
          onClick={handleEndRound}
          disabled={endBusy}
          className="w-full rounded-2xl border-white/10 text-xs font-extrabold"
        >
          {endBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <SkipForward className="h-4 w-4" />}
          إنهاء الجولة والانتقال إلى التالية
        </Button>
      ) : null}

      <PieceCard round={round} me={me} offsetMs={offsetMs} />

      {state.powers?.enabled ? (
        <PowerPanel
          powers={state.powers}
          round={round}
          solved={team.solved}
          busy={powerBusy}
          message={powerMessage}
          onUse={handlePower}
        />
      ) : null}

      <SaboteurPanel
        saboteur={state.saboteur}
        busy={sabotageBusy}
        message={sabotageMessage}
        onSabotage={handleSabotage}
      />

      <AnswerPanel
        round={round}
        teamSize={room.teamSize}
        onSubmit={handleAnswer}
        busy={busy}
        solved={team.solved}
        feedback={feedback}
      />

      {feedback?.error && (
        <p className="flex items-center gap-2 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs font-bold text-rose-300">
          <TriangleAlert className="h-4 w-4" />
          {feedback.error}
        </p>
      )}

      <BotActivity bots={state.bots} meTeam={me.team} />

      <div className="surface flex items-center justify-between rounded-3xl px-5 py-4 text-xs font-bold">
        <span className="flex items-center gap-2 text-muted-foreground">
          <Users className="h-4 w-4" />
          {team.label}
        </span>
        <span className="flex items-center gap-2 text-muted-foreground">
          <Swords className="h-4 w-4" />
          {opponent.label}
          <span className={opponent.solved ? "text-emerald-300" : "text-amber-300"}>
            {opponent.solved ? "حلّ" : "يحاول"}
          </span>
        </span>
      </div>
    </div>
  );
}