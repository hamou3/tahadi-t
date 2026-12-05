import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Gavel, Loader2, Send, Sparkles } from "lucide-react";
import { nextPartyTurn, submitCourtArgument, submitCourtVote } from "@/lib/party-fns";
import PartyScoreBar from "@/components/party/PartyScoreBar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const TEAM_TONES = {
  A: { border: "border-violet-400/25", bg: "bg-violet-400/[0.06]", text: "text-violet-200", dot: "bg-violet-400" },
  B: { border: "border-sky-400/25", bg: "bg-sky-400/[0.06]", text: "text-sky-200", dot: "bg-sky-400" },
};

function TeamArguments({ party, team, argumentsList }) {
  const tone = TEAM_TONES[team];
  const side = team === "A" ? "مع القضية" : "ضد القضية";
  const lines = argumentsList.filter((item) => item.team === team);
  return (
    <div className={cn("rounded-3xl border p-4", tone.border, tone.bg)}>
      <div className="flex items-center justify-between gap-2">
        <p className="flex min-w-0 items-center gap-2 text-xs font-extrabold">
          <span className={cn("h-2 w-2 rounded-full", tone.dot)} />
          <span className="truncate">{party.teamNames[team]}</span>
        </p>
        <span className={cn("shrink-0 text-[10px] font-extrabold", tone.text)}>{side}</span>
      </div>
      <div className="mt-3 space-y-1.5">
        {lines.length ? (
          lines.map((item) => (
            <p key={item.id} className="rounded-xl bg-black/20 px-2.5 py-2 text-[11px] leading-relaxed">
              <span className="font-extrabold text-foreground/70">{item.name}: </span>
              <span className="text-foreground/90">{item.value}</span>
            </p>
          ))
        ) : (
          <p className="rounded-xl border border-dashed border-white/10 px-2.5 py-4 text-center text-[10px] text-muted-foreground">
            لسه مفيش مرافعة من الفريق ده
          </p>
        )}
      </div>
    </div>
  );
}

export default function CourtTurnView({ state, partyId, offsetMs, onRefresh }) {
  const { party, turn, me } = state;
  const argue = useServerFn(submitCourtArgument);
  const vote = useServerFn(submitCourtVote);
  const next = useServerFn(nextPartyTurn);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const [notice, setNotice] = useState("");

  const reveal = turn.phase === "reveal";
  const debating = turn.phase === "debate";
  const voting = turn.phase === "voting";
  const mySide = me.team === "A" ? "مع القضية" : me.team === "B" ? "ضد القضية" : "";

  async function run(fn, payload) {
    setBusy(true);
    setNotice("");
    try {
      const result = await fn({ data: payload });
      if (!result?.ok) setNotice(result?.error || "تعذّر تنفيذ الطلب.");
      await onRefresh();
    } catch {
      setNotice("تعذّر الاتصال بالخادم. حاول تاني.");
    } finally {
      setBusy(false);
    }
  }

  async function sendArgument(event) {
    event.preventDefault();
    const value = text.trim();
    if (!value || busy) return;
    await run(argue, { partyId, text: value });
    setText("");
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pb-24 pt-6">
      <PartyScoreBar party={party} turn={turn} offsetMs={offsetMs} onExpire={onRefresh} />

      <div className="surface mt-5 rounded-[28px] p-6">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/15 px-2.5 py-1 text-[10px] font-extrabold text-primary">
          <Gavel className="h-3 w-3" />
          المحكمة
        </span>
        <h2 className="mt-3 text-xl font-black leading-snug">{turn.question}</h2>
        {turn.detail ? (
          <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{turn.detail}</p>
        ) : null}
        <div className="mt-4 flex flex-wrap items-center gap-2 text-[10px] font-extrabold">
          <span className="rounded-full bg-violet-400/15 px-2.5 py-1 text-violet-200">
            {party.teamNames.A} — مع القضية
          </span>
          <span className="rounded-full bg-sky-400/15 px-2.5 py-1 text-sky-200">
            {party.teamNames.B} — ضد القضية
          </span>
        </div>
        {mySide ? (
          <p className="mt-3 text-[11px] font-bold text-muted-foreground">
            دورك: <span className="text-foreground">{mySide}</span>
          </p>
        ) : null}
      </div>

      {turn.phase === "brief" ? (
        <div className="surface mt-4 rounded-3xl p-6 text-center">
          <Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" />
          <p className="mt-3 text-sm font-extrabold">اقرأ القضية… المرافعة هتبدأ حالاً</p>
          <p className="mt-1 text-[11px] text-muted-foreground">جهّز حجتك في ثوانٍ.</p>
        </div>
      ) : null}

      {debating || voting || reveal ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <TeamArguments party={party} team="A" argumentsList={turn.arguments || []} />
          <TeamArguments party={party} team="B" argumentsList={turn.arguments || []} />
        </div>
      ) : null}

      {debating ? (
        <form onSubmit={sendArgument} className="surface mt-4 flex items-center gap-2 rounded-3xl p-3">
          <Input
            value={text}
            onChange={(event) => setText(event.target.value.slice(0, 140))}
            placeholder={turn.myArgument ? "عدّل مرافعتك…" : "اكتب مرافعتك في سطر…"}
            className="h-11 rounded-2xl border-white/10 bg-black/30 text-sm font-bold"
          />
          <Button
            type="submit"
            size="icon"
            className="h-11 w-11 shrink-0 rounded-2xl"
            disabled={busy || !text.trim()}
            aria-label="إرسال المرافعة"
          >
            <Send className="h-4 w-4" />
          </Button>
        </form>
      ) : null}

      {voting ? (
        <div className="mt-4">
          <p className="text-center text-[11px] font-bold text-muted-foreground">
            {turn.voteCount} من {turn.playerCount || state.players.length} صوّتوا — صوّت للفريق التاني.
          </p>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {["A", "B"].map((team) => {
              const tone = TEAM_TONES[team];
              const mine = turn.myVote === team;
              const disabled = busy || me.team === team;
              return (
                <button
                  key={team}
                  type="button"
                  disabled={disabled}
                  onClick={() => run(vote, { partyId, team })}
                  className={cn(
                    "rounded-3xl border p-4 text-start transition-all",
                    tone.border,
                    tone.bg,
                    mine ? "ring-1 ring-white/30" : "",
                    disabled ? "opacity-50" : "hover:-translate-y-0.5 hover:border-white/30",
                  )}
                >
                  <p className="text-sm font-extrabold">{party.teamNames[team]}</p>
                  <p className={cn("mt-1 text-[10px] font-extrabold", tone.text)}>
                    {mine ? "صوتك محفوظ" : me.team === team ? "مش مسموح تصوّت لفريقك" : "صوّت للفريق ده"}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {notice ? <p className="mt-3 text-center text-[11px] font-bold text-amber-200">{notice}</p> : null}

      {reveal ? (
        <div className="surface mt-4 rounded-3xl p-5">
          <div className="grid grid-cols-2 gap-3 text-center">
            {["A", "B"].map((team) => (
              <div key={team} className={cn("rounded-2xl border p-3", TEAM_TONES[team].border)}>
                <p className="truncate text-[10px] font-extrabold text-foreground/70">{party.teamNames[team]}</p>
                <p className="mt-1 font-mono text-3xl font-black tabular-nums">
                  {turn.courtVotes?.[team] || 0}
                </p>
                <p className="text-[10px] font-bold text-muted-foreground">صوت</p>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-xs font-extrabold">
              <Sparkles className="h-4 w-4 text-primary" />
              {turn.winnerTeam
                ? `${party.teamNames[turn.winnerTeam]} كسبوا القضية و+${turn.points} نقطة`
                : "الأصوات متعادلة — مفيش نقاط"}
            </p>
            {me.isHost ? (
              <Button className="rounded-2xl font-extrabold" disabled={busy} onClick={() => run(next, { partyId })}>
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                القضية التالية
              </Button>
            ) : (
              <span className="text-[11px] font-bold text-muted-foreground">استنى المضيف…</span>
            )}
          </div>
        </div>
      ) : null}

      {turn.phase !== "brief" && !reveal ? (
        <div className="mt-4 rounded-3xl border border-white/10 bg-white/[0.02] p-4">
          <p className="text-[11px] font-extrabold text-foreground/70">إزاي القضية بتتحسم</p>
          <ul className="mt-2 space-y-1.5 text-[10px] leading-relaxed text-muted-foreground">
            <li>٦٠ ثانية مرافعة — كل لاعب يكتب سطر واحد ويقدر يعدّله.</li>
            <li>بعدها ٢٥ ثانية تصويت، وكل لاعب يصوّت للفريق التاني بس.</li>
            <li>الفريق الأكتر أصوات ياخد ١٠ نقاط، والتعادل بدون نقاط.</li>
          </ul>
        </div>
      ) : null}
    </main>
  );
}