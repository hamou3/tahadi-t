import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeftRight, Check, Loader2, Sparkles } from "lucide-react";
import { nextPartyTurn, submitSidePick } from "@/lib/party-fns";
import PartyScoreBar from "@/components/party/PartyScoreBar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const SIDE_TONES = [
  { border: "border-violet-400/30", bg: "bg-violet-400/[0.07]", text: "text-violet-200", dot: "bg-violet-400" },
  { border: "border-sky-400/30", bg: "bg-sky-400/[0.07]", text: "text-sky-200", dot: "bg-sky-400" },
];

export default function SideTurnView({ state, partyId, offsetMs, onRefresh }) {
  const { party, turn, me } = state;
  const submit = useServerFn(submitSidePick);
  const next = useServerFn(nextPartyTurn);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const reveal = turn.phase === "reveal";
  const total = turn.playerCount || state.players.length;

  async function choose(option) {
    if (busy || reveal) return;
    setBusy(true);
    setNotice("");
    try {
      const result = await submit({ data: { partyId, option } });
      if (!result?.ok) setNotice(result?.error || "تعذّر حفظ الاختيار.");
      await onRefresh();
    } catch {
      setNotice("تعذّر الاتصال بالخادم. حاول تاني.");
    } finally {
      setBusy(false);
    }
  }

  async function advance() {
    setBusy(true);
    setNotice("");
    try {
      const result = await next({ data: { partyId } });
      if (!result?.ok) setNotice(result?.error || "تعذّر نقل السؤال.");
      await onRefresh();
    } catch {
      setNotice("تعذّر الاتصال بالخادم.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pb-24 pt-6">
      <PartyScoreBar party={party} turn={turn} offsetMs={offsetMs} onExpire={onRefresh} />

      <div className="surface mt-5 rounded-[28px] p-6 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/15 px-2.5 py-1 text-[10px] font-extrabold text-secondary">
          <ArrowLeftRight className="h-3 w-3" />
          بدّل مكانك
        </span>
        <h2 className="mt-3 text-2xl font-black leading-snug">{turn.question}</h2>
        <p className="mt-2 text-[11px] font-bold text-muted-foreground">
          {reveal
            ? "الأقلية هي اللي كسبت النقاط."
            : `${turn.pickCount} من ${total} اختاروا — الاختيار سرّي لحد ما الوقت يخلص.`}
        </p>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {turn.options.map((option, index) => {
          const tone = SIDE_TONES[index % SIDE_TONES.length];
          const mine = turn.myPick === option;
          const count = (turn.sideCounts || []).find((item) => item.option === option)?.count || 0;
          const minority = reveal && turn.minority === option;
          return (
            <button
              key={option}
              type="button"
              disabled={busy || reveal}
              onClick={() => choose(option)}
              className={cn(
                "rounded-3xl border p-5 text-start transition-all",
                tone.border,
                tone.bg,
                mine ? "ring-1 ring-white/30" : "",
                !reveal && !mine ? "hover:-translate-y-0.5 hover:border-white/30" : "",
                reveal ? "cursor-default" : "",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-lg font-black">
                  <span className={cn("h-2.5 w-2.5 rounded-full", tone.dot)} />
                  {option}
                </span>
                {mine ? (
                  <span className={cn("flex items-center gap-1 text-[10px] font-extrabold", tone.text)}>
                    <Check className="h-3.5 w-3.5" />
                    اختيارك
                  </span>
                ) : null}
              </div>

              {reveal ? (
                <>
                  <p className="mt-3 font-mono text-3xl font-black tabular-nums">{count}</p>
                  <p className="text-[10px] font-bold text-muted-foreground">من {total} لاعب</p>
                  {minority ? (
                    <span className="mt-2 inline-flex rounded-full bg-emerald-400/15 px-2 py-0.5 text-[9px] font-extrabold text-emerald-200">
                      الأقلية — نقاط!
                    </span>
                  ) : null}
                  <div className="mt-3 space-y-1">
                    {(turn.sidePicks || [])
                      .filter((pick) => pick.value === option)
                      .map((pick) => (
                        <p key={`${pick.name}-${option}`} className="truncate text-[11px] font-bold text-foreground/70">
                          {pick.name}
                        </p>
                      ))}
                  </div>
                </>
              ) : (
                <p className="mt-3 text-[11px] font-bold text-muted-foreground">
                  {mine ? "ثابت على اختيارك — تقدر تغيّره قبل ما الوقت يخلص." : "اضغط لو دي جهتك."}
                </p>
              )}
            </button>
          );
        })}
      </div>

      {notice ? <p className="mt-3 text-center text-[11px] font-bold text-amber-200">{notice}</p> : null}

      {reveal ? (
        <div className="surface mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
          <p className="flex items-center gap-2 text-xs font-extrabold">
            <Sparkles className="h-4 w-4 text-primary" />
            {turn.winnerTeam
              ? `${party.teamNames[turn.winnerTeam]} خدوا +${turn.points} نقطة`
              : "الجولة انتهت بدون نقاط"}
          </p>
          {me.isHost ? (
            <Button className="rounded-2xl font-extrabold" disabled={busy} onClick={advance}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              السؤال التالي
            </Button>
          ) : (
            <span className="text-[11px] font-bold text-muted-foreground">استنى المضيف…</span>
          )}
        </div>
      ) : (
        <div className="mt-4 rounded-3xl border border-white/10 bg-white/[0.02] p-4">
          <p className="text-[11px] font-extrabold text-foreground/70">إزاي تكسب</p>
          <ul className="mt-2 space-y-1.5 text-[10px] leading-relaxed text-muted-foreground">
            <li>اللي يختاروا الجهة الأقل عدداً ياخدوا ٥ نقاط لكل لاعب لفريقهم.</li>
            <li>لو الخيارين متساويين، مفيش نقاط لأي حد.</li>
            <li>مفيش إجابة صح — المهم تقرأ أصحابك صح.</li>
          </ul>
        </div>
      )}
    </main>
  );
}