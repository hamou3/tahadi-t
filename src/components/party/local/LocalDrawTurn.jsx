import { useState } from "react";
import { Brush, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import DrawBoard from "@/components/party/DrawBoard";
import PassGate from "@/components/party/local/PassGate";
import useCountdown from "@/components/party/local/useCountdown";
import { TEAM_LABELS, buildTurnPayload, teamMembers } from "@/lib/local-party";
import { cn } from "@/lib/utils";

/** الخربشة المجنونة على جهاز واحد: الرسّام يختار كلمة ويرسم، وفريقه يخمّن. */
export default function LocalDrawTurn({ players, turn, onScore, onDone }) {
  const roster = teamMembers(players, turn.team);
  const drawer = roster[(turn.round - 1) % roster.length];
  const rival = turn.team === "A" ? "B" : "A";
  const [payload] = useState(() => buildTurnPayload("draw", turn.round));
  const [step, setStep] = useState("handoff");
  const [word, setWord] = useState("");
  const [strokes, setStrokes] = useState([]);
  const [points, setPoints] = useState(0);
  const drawLeft = useCountdown(30, step === "draw");
  const stealLeft = useCountdown(10, step === "steal");

  const award = (team, value) => {
    setPoints(value);
    if (value) onScore(team, value);
    setStep("reveal");
  };

  if (step === "handoff") {
    return (
      <PassGate
        name={drawer.name}
        role="الرسّام"
        hint="اختار كلمة وارسمها لفريقك. محدش يشوف الشاشة غيرك."
        onReady={() => setStep("pick")}
      />
    );
  }

  if (step === "pick") {
    return (
      <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-5">
        <p className="text-[11px] font-extrabold text-muted-foreground">يا {drawer.name}، اختار كلمة ترسمها</p>
        <div className="mt-3 grid gap-2">
          {payload.options.map((option) => (
            <Button
              key={option}
              variant="outline"
              className="h-14 rounded-2xl text-lg font-black"
              onClick={() => {
                setWord(option);
                setStep("draw");
              }}
            >
              {option}
            </Button>
          ))}
        </div>
      </div>
    );
  }

  if (step === "draw" || step === "steal") {
    const stealing = step === "steal";
    const left = stealing ? stealLeft : drawLeft;
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <div>
            <p className="text-[10px] font-extrabold text-muted-foreground">
              {stealing ? `فرصة سرقة لـ${TEAM_LABELS[rival]}` : `دور ${TEAM_LABELS[turn.team]}`}
            </p>
            <p className="text-sm font-black">{stealing ? "خمّنوا الرسمة" : `${drawer.name} بيرسم`}</p>
          </div>
          <span
            className={cn(
              "rounded-xl px-3 py-1.5 text-lg font-black",
              left <= 5 ? "bg-rose-500/20 text-rose-200" : "bg-primary/15 text-primary",
            )}
          >
            {left}
          </span>
        </div>
        {!stealing ? (
          <p className="rounded-2xl bg-primary/10 px-4 py-2 text-center text-sm font-black text-primary">الكلمة: {word}</p>
        ) : null}
        <DrawBoard strokes={strokes} canDraw={!stealing} onCommit={setStrokes} />
        <div className="grid gap-2 sm:grid-cols-2">
          <Button
            className="h-12 rounded-2xl font-extrabold"
            onClick={() => award(stealing ? rival : turn.team, stealing ? 6 : 10)}
          >
            <Check className="h-4 w-4" />
            {stealing ? "سرقناها!" : "فريقنا خمّنها"}
          </Button>
          <Button
            variant="outline"
            className="h-12 rounded-2xl font-extrabold"
            onClick={() => (stealing ? setStep("reveal") : setStep("steal"))}
          >
            {stealing ? "مفيش سرقة" : "محدش خمّن"}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-6 text-center">
      <Brush className="mx-auto h-6 w-6 text-primary" />
      <p className="mt-3 text-[11px] font-extrabold text-muted-foreground">الكلمة كانت</p>
      <p className="mt-1 text-2xl font-black">{word}</p>
      <p className="mt-2 text-sm font-bold text-muted-foreground">
        {points ? `+${points} نقطة` : "مفيش نقاط في الدور ده"}
      </p>
      <Button className="mt-5 h-12 w-full rounded-2xl font-extrabold" onClick={onDone}>
        التالي
      </Button>
    </div>
  );
}