import { cn } from "@/lib/utils";
import Timer from "@/components/game/Timer";

function TeamPill({ name, score, tone, active }) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-2xl border px-3 py-1.5 transition-colors",
        active ? "border-white/25 bg-white/[0.07]" : "border-white/10 bg-white/[0.02]",
      )}
    >
      <span className={cn("h-2 w-2 rounded-full", tone)} />
      <span className="max-w-[7rem] truncate text-[11px] font-extrabold text-foreground/80">{name}</span>
      <span className="font-mono text-sm font-black tabular-nums">{score}</span>
    </div>
  );
}

/** شريط النتيجة: اسم الفريقين ونقاطهما، الجولة الحالية، ومؤقت المرحلة. */
export default function PartyScoreBar({ party, turn, offsetMs, onExpire }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <TeamPill name={party.teamNames.A} score={party.scoreA} tone="bg-violet-400" active={turn?.team === "A"} />
        <span className="text-[10px] font-bold text-muted-foreground">ضد</span>
        <TeamPill name={party.teamNames.B} score={party.scoreB} tone="bg-sky-400" active={turn?.team === "B"} />
      </div>
      <div className="flex items-center gap-2">
        <span className="rounded-full bg-white/5 px-3 py-1.5 text-[11px] font-bold text-muted-foreground">
          جولة {Math.max(1, party.roundIndex)} من {party.rounds}
        </span>
        {turn?.endsAt ? <Timer endsAt={turn.endsAt} offsetMs={offsetMs} onExpire={onExpire} /> : null}
      </div>
    </div>
  );
}