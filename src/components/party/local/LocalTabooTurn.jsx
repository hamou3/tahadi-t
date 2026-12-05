import { useState } from "react";
import { Ban, Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import PassGate from "@/components/party/local/PassGate";
import useCountdown from "@/components/party/local/useCountdown";
import { TEAM_LABELS, buildTurnPayload, teamMembers } from "@/lib/local-party";
import { cn } from "@/lib/utils";

/** ممنوع تقولها على جهاز واحد: الشارح يشوف الكلمة والممنوع، وفريقه يخمّن. */
export default function LocalTabooTurn({ players, turn, onScore, onDone }) {
  const roster = teamMembers(players, turn.team);
  const describer = roster[(turn.round - 1) % roster.length];
  const [payload] = useState(() => buildTurnPayload("taboo", turn.round));
  const [step, setStep] = useState("handoff");
  const [points, setPoints] = useState(0);
  const left = useCountdown(45, step === "describe");

  const award = (value) => {
    setPoints(value);
    if (value) onScore(turn.team, value);
    setStep("reveal");
  };

  if (step === "handoff") {
    return (
      <PassGate
        name={describer.name}
        role="الشارح"
        hint="اشرح الكلمة من غير ما تقول أي كلمة من الممنوع. محدش يشوف الشاشة غيرك."
        onReady={() => setStep("describe")}
      />
    );
  }

  if (step === "describe") {
    return (
      <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-5 text-center">
        <div className="flex items-center justify-between">
          <p className="text-[10px] font-extrabold text-muted-foreground">دور {TEAM_LABELS[turn.team]}</p>
          <span className={cn("rounded-xl px-3 py-1 text-lg font-black", left <= 8 ? "bg-rose-500/20 text-rose-200" : "bg-primary/15 text-primary")}>
            {left}
          </span>
        </div>
        <p className="mt-4 text-3xl font-black">{payload.word}</p>
        <p className="mt-4 flex items-center justify-center gap-1.5 text-[11px] font-extrabold text-rose-300">
          <Ban className="h-3.5 w-3.5" />
          ممنوع تقول
        </p>
        <div className="mt-2 flex flex-wrap justify-center gap-1.5">
          {payload.banned.map((word) => (
            <span key={word} className="rounded-full bg-rose-500/15 px-3 py-1 text-[11px] font-extrabold text-rose-200">
              {word}
            </span>
          ))}
        </div>
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          <Button className="h-12 rounded-2xl font-extrabold" onClick={() => award(10)}>
            <Check className="h-4 w-4" />
            خمّنوها
          </Button>
          <Button variant="outline" className="h-12 rounded-2xl font-extrabold" onClick={() => award(0)}>
            <X className="h-4 w-4" />
            فات الوقت
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-6 text-center">
      <p className="text-[11px] font-extrabold text-muted-foreground">الكلمة كانت</p>
      <p className="mt-1 text-2xl font-black">{payload.word}</p>
      <p className="mt-2 text-sm font-bold text-muted-foreground">{points ? `+${points} نقطة` : "مفيش نقاط في الدور ده"}</p>
      <Button className="mt-5 h-12 w-full rounded-2xl font-extrabold" onClick={onDone}>
        التالي
      </Button>
    </div>
  );
}