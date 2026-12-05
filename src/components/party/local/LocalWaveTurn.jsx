import { useState } from "react";
import { Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import PassGate from "@/components/party/local/PassGate";
import { TEAM_LABELS, buildTurnPayload, majorityOf } from "@/lib/local-party";
import { cn } from "@/lib/utils";

/** على نفس الموجة على جهاز واحد: كل واحد يختار سراً، وبعدين نشوف مين متفق. */
export default function LocalWaveTurn({ players, turn, onScore, onDone }) {
  const [payload] = useState(() => buildTurnPayload("wave", turn.round));
  const [picks, setPicks] = useState([]);
  const [ready, setReady] = useState(false);
  const current = players[picks.length];

  const choose = (value) => {
    setPicks([...picks, { name: current.name, team: current.team, value }]);
    setReady(false);
  };

  if (current && !ready) {
    return (
      <PassGate
        name={current.name}
        role={`${TEAM_LABELS[current.team]} · ${picks.length + 1}/${players.length}`}
        hint="اقرأ السؤال واختار إجابتك. محدش يشوف اختيارك."
        onReady={() => setReady(true)}
      />
    );
  }

  if (current) {
    return (
      <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-5">
        <p className="text-sm font-black leading-relaxed">{payload.question}</p>
        <div className="mt-4 grid gap-2">
          {payload.options.map((option) => (
            <Button key={option} variant="outline" className="h-12 justify-start rounded-2xl px-4 text-sm font-extrabold" onClick={() => choose(option)}>
              {option}
            </Button>
          ))}
        </div>
      </div>
    );
  }

  const results = ["A", "B"].map((team) => {
    const own = picks.filter((pick) => pick.team === team);
    const best = majorityOf(own.map((pick) => pick.value));
    return { team, ...best, points: best.count * 5, picks: own };
  });

  return (
    <div className="space-y-3">
      <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-5">
        <p className="flex items-center gap-1.5 text-[11px] font-extrabold text-primary">
          <Radio className="h-3.5 w-3.5" />
          {payload.question}
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {results.map((result) => (
            <div
              key={result.team}
              className={cn(
                "rounded-2xl border p-3",
                result.team === "A" ? "border-violet-400/30 bg-violet-400/[0.07]" : "border-sky-400/30 bg-sky-400/[0.07]",
              )}
            >
              <p className="text-[10px] font-extrabold text-muted-foreground">{TEAM_LABELS[result.team]}</p>
              <p className="mt-1 text-sm font-black">{result.option || "مفيش اتفاق"}</p>
              <p className="mt-1 text-[11px] font-bold text-muted-foreground">
                {result.count} من {result.picks.length} على نفس الموجة
              </p>
              <div className="mt-2 space-y-1">
                {result.picks.map((pick) => (
                  <p key={pick.name} className="truncate text-[10px] text-muted-foreground">
                    {pick.name}: {pick.value}
                  </p>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <Button
        className="h-12 w-full rounded-2xl font-extrabold"
        onClick={() => {
          results.forEach((result) => result.points && onScore(result.team, result.points));
          onDone();
        }}
      >
        التالي
      </Button>
    </div>
  );
}