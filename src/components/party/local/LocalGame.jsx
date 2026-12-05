import { useMemo, useState } from "react";
import LocalCourtTurn from "@/components/party/local/LocalCourtTurn";
import LocalDrawTurn from "@/components/party/local/LocalDrawTurn";
import LocalResults from "@/components/party/local/LocalResults";
import LocalSideTurn from "@/components/party/local/LocalSideTurn";
import LocalSilentTurn from "@/components/party/local/LocalSilentTurn";
import LocalTabooTurn from "@/components/party/local/LocalTabooTurn";
import LocalWaveTurn from "@/components/party/local/LocalWaveTurn";
import { TEAM_LABELS, buildLocalTurns } from "@/lib/local-party";
import { cn } from "@/lib/utils";

const TURNS = {
  draw: LocalDrawTurn,
  wave: LocalWaveTurn,
  taboo: LocalTabooTurn,
  side: LocalSideTurn,
  court: LocalCourtTurn,
  silent: LocalSilentTurn,
};

/** محرك اللعب على جهاز واحد: يدير الأدوار والنقاط كلها في المتصفح بدون غرف أونلاين. */
export default function LocalGame({ mode, players, rounds, contentSet, onExit }) {
  const turns = useMemo(() => buildLocalTurns(mode, rounds), [mode, rounds]);
  const [index, setIndex] = useState(0);
  const [scores, setScores] = useState({ A: 0, B: 0 });
  const turn = turns[index];
  const Turn = TURNS[mode];

  if (!turn) {
    return <LocalResults players={players} scores={scores} onExit={onExit} />;
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-[11px] font-extrabold">
        <span className="text-muted-foreground">
          دور {index + 1} من {turns.length}
        </span>
        <span className="flex items-center gap-3">
          <span className={cn("flex items-center gap-1", "text-violet-200")}>
            <i className="h-1.5 w-1.5 rounded-full bg-violet-400" />
            {TEAM_LABELS.A} {scores.A}
          </span>
          <span className="flex items-center gap-1 text-sky-200">
            <i className="h-1.5 w-1.5 rounded-full bg-sky-400" />
            {TEAM_LABELS.B} {scores.B}
          </span>
        </span>
      </div>

      <Turn
        key={turn.id}
        players={players}
        turn={turn}
        contentSet={contentSet}
        onScore={(team, points) => setScores((prev) => ({ ...prev, [team]: prev[team] + points }))}
        onDone={() => setIndex((value) => value + 1)}
      />
    </div>
  );
}