import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Loader2, Radio, Sparkles } from "lucide-react";
import { nextPartyTurn, submitPartyPick } from "@/lib/party-fns";
import PartyScoreBar from "@/components/party/PartyScoreBar";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

function TeamResult({ label, tone, result, members }) {
  return (
    <div className={cn("rounded-3xl border p-4", tone)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-extrabold">{label}</p>
        <span className="rounded-full bg-black/20 px-2 py-0.5 text-[10px] font-extrabold">+{result.points}</span>
      </div>
      <p className="mt-2 text-sm font-black text-foreground">{result.majority || "مفيش اختيار"}</p>
      <p className="text-[10px] font-bold text-muted-foreground">
        {result.count} على نفس الموجة من {members}
      </p>
      <div className="mt-3 space-y-1">
        {result.picks.map((pick) => (
          <div key={pick.name} className="flex items-center justify-between gap-2 text-[11px]">
            <span className="truncate font-bold text-foreground/70">{pick.name}</span>
            <span
              className={cn(
                "truncate font-bold",
                pick.value === result.majority ? "text-emerald-300" : "text-muted-foreground",
              )}
            >
              {pick.value || "—"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function WaveTurnView({ state, partyId, offsetMs, onRefresh }) {
  const { party, turn, me } = state;
  const submit = useServerFn(submitPartyPick);
  const next = useServerFn(nextPartyTurn);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  const reveal = turn.phase === "reveal";
  const myPick = turn.myGuess;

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

  const membersA = state.players.filter((player) => player.team === "A").length;
  const membersB = state.players.filter((player) => player.team === "B").length;

  return (
    <main className="mx-auto max-w-3xl px-4 pb-24 pt-6">
      <PartyScoreBar party={party} turn={turn} offsetMs={offsetMs} onExpire={onRefresh} />

      <div className="surface mt-5 rounded-[28px] p-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/15 px-2.5 py-1 text-[10px] font-extrabold text-secondary">
          <Radio className="h-3 w-3" />
          على نفس الموجة
        </span>
        <h2 className="mt-3 text-2xl font-black leading-snug">{turn.question}</h2>
        <p className="mt-2 text-[11px] font-bold text-muted-foreground">
          {reveal
            ? "شوفوا مين كان على نفس الموجة."
            : `${turn.answeredCount} من ${turn.humanCount} اختاروا — الاختيار سرّي لحد ما الكل يخلص.`}
        </p>
      </div>

      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        {turn.options.map((option) => {
          const mine = myPick === option;
          return (
            <button
              key={option}
              type="button"
              disabled={busy || reveal}
              onClick={() => choose(option)}
              className={cn(
                "flex items-center justify-between gap-3 rounded-2xl border px-4 py-4 text-start text-sm font-extrabold transition-all",
                mine
                  ? "border-secondary/60 bg-secondary/15 text-foreground"
                  : "border-white/10 bg-white/[0.03] text-foreground/80 hover:border-white/25",
                reveal && "opacity-70",
              )}
            >
              <span>{option}</span>
              {mine ? (
                <span className="flex items-center gap-1 text-[10px] font-extrabold text-secondary">
                  <Check className="h-3.5 w-3.5" />
                  اختيارك
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {notice ? <p className="mt-3 text-center text-[11px] font-bold text-amber-200">{notice}</p> : null}

      {reveal && turn.result ? (
        <div className="mt-5 space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <TeamResult
              label={party.teamNames.A}
              tone="border-violet-400/25 bg-violet-400/[0.07]"
              result={turn.result.A}
              members={membersA}
            />
            <TeamResult
              label={party.teamNames.B}
              tone="border-sky-400/25 bg-sky-400/[0.07]"
              result={turn.result.B}
              members={membersB}
            />
          </div>
          <div className="surface flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
            <p className="flex items-center gap-2 text-xs font-extrabold">
              <Sparkles className="h-4 w-4 text-primary" />
              {turn.winnerTeam
                ? `${party.teamNames[turn.winnerTeam]} أقرب لفريقهم`
                : "الجولة انتهت بالتعادل"}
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
        </div>
      ) : (
        <p className="mt-5 text-center text-[11px] text-muted-foreground">
          اختيارك محفوظ. لو غيّرت رأيك اختار تاني قبل ما الوقت يخلص.
        </p>
      )}
    </main>
  );
}