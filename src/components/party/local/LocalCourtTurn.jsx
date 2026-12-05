import { useState } from "react";
import { Gavel } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import PassGate from "@/components/party/local/PassGate";
import { TEAM_LABELS, buildTurnPayload } from "@/lib/local-party";
import { cn } from "@/lib/utils";

/** المحكمة على جهاز واحد: مرافعة مكتوبة من الكل، وبعدين تصويت سرّي واحد واحد. */
export default function LocalCourtTurn({ players, turn, onScore, onDone }) {
  const [payload] = useState(() => buildTurnPayload("court", turn.round));
  const [step, setStep] = useState("debate");
  const [args, setArgs] = useState({});
  const [votes, setVotes] = useState([]);
  const [ready, setReady] = useState(false);
  const voter = players[votes.length];

  if (step === "debate") {
    return (
      <div className="space-y-3">
        <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-5">
          <p className="flex items-center gap-1.5 text-[11px] font-extrabold text-primary">
            <Gavel className="h-3.5 w-3.5" />
            القضية
          </p>
          <p className="mt-2 text-base font-black leading-relaxed">{payload.claim}</p>
          {payload.detail ? <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{payload.detail}</p> : null}
          <div className="mt-3 flex flex-wrap gap-2 text-[10px] font-extrabold">
            <span className="rounded-full bg-violet-400/15 px-2.5 py-1 text-violet-100">{TEAM_LABELS.A} مع القضية</span>
            <span className="rounded-full bg-sky-400/15 px-2.5 py-1 text-sky-100">{TEAM_LABELS.B} ضد القضية</span>
          </div>
        </div>

        <div className="space-y-2">
          {players.map((player) => (
            <div key={player.id} className="flex items-center gap-2">
              <span
                className={cn(
                  "w-24 shrink-0 truncate rounded-lg px-2 py-1 text-[10px] font-extrabold",
                  player.team === "A" ? "bg-violet-400/15 text-violet-100" : "bg-sky-400/15 text-sky-100",
                )}
              >
                {player.name}
              </span>
              <Input
                value={args[player.id] || ""}
                onChange={(event) => setArgs({ ...args, [player.id]: event.target.value.slice(0, 140) })}
                placeholder="مرافعته في سطر…"
                className="h-10 rounded-xl border-white/10 bg-black/25 text-[12px]"
              />
            </div>
          ))}
        </div>

        <Button className="h-12 w-full rounded-2xl font-extrabold" onClick={() => setStep("vote")}>
          خلصنا المرافعة — نصوّت
        </Button>
      </div>
    );
  }

  if (step === "vote" && voter && !ready) {
    return (
      <PassGate
        name={voter.name}
        role={`${TEAM_LABELS[voter.team]} · ${votes.length + 1}/${players.length}`}
        hint="صوّت للفريق اللي شايف إن مرافعته أقوى. مش مسموح تصوّت لفريقك."
        onReady={() => setReady(true)}
      />
    );
  }

  if (step === "vote" && voter) {
    return (
      <div className="grid gap-2 sm:grid-cols-2">
        {["A", "B"].map((team) => {
          const own = team === voter.team;
          return (
            <Button
              key={team}
              variant="outline"
              disabled={own}
              className="h-14 rounded-2xl text-sm font-extrabold"
              onClick={() => {
                setVotes([...votes, { name: voter.name, team, value: team }]);
                setReady(false);
              }}
            >
              {TEAM_LABELS[team]}
              {own ? <span className="ms-1 text-[10px] text-muted-foreground">(فريقك)</span> : null}
            </Button>
          );
        })}
      </div>
    );
  }

  const counts = { A: votes.filter((vote) => vote.value === "A").length, B: votes.filter((vote) => vote.value === "B").length };
  const winner = counts.A === counts.B ? "" : counts.A > counts.B ? "A" : "B";

  return (
    <div className="space-y-3">
      <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-5 text-center">
        <p className="text-[11px] font-extrabold text-muted-foreground">حكم المحكمة</p>
        <p className="mt-1 text-xl font-black">
          {winner ? `${TEAM_LABELS[winner]} كسبوا القضية (+10)` : "تعادل في الأصوات — مفيش نقاط"}
        </p>
        <div className="mt-3 flex justify-center gap-2 text-[11px] font-extrabold">
          <span className="rounded-full bg-violet-400/15 px-3 py-1 text-violet-100">{counts.A} صوت</span>
          <span className="rounded-full bg-sky-400/15 px-3 py-1 text-sky-100">{counts.B} صوت</span>
        </div>
        <div className="mt-3 space-y-1 text-start">
          {players.filter((player) => args[player.id]).map((player) => (
            <p key={player.id} className="text-[11px] text-muted-foreground">
              <span className="font-extrabold text-foreground">{player.name}: </span>
              {args[player.id]}
            </p>
          ))}
        </div>
      </div>
      <Button
        className="h-12 w-full rounded-2xl font-extrabold"
        onClick={() => {
          if (winner) onScore(winner, 10);
          onDone();
        }}
      >
        التالي
      </Button>
    </div>
  );
}