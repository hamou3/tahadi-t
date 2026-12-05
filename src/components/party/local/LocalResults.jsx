import { Link } from "@tanstack/react-router";
import { Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TEAM_LABELS } from "@/lib/local-party";
import { cn } from "@/lib/utils";

export default function LocalResults({ players, scores, onExit }) {
  const winner = scores.A === scores.B ? "" : scores.A > scores.B ? "A" : "B";
  const team = (key) => players.filter((player) => player.team === key);

  return (
    <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-7 text-center">
      <Trophy className="mx-auto h-7 w-7 text-amber-300" />
      <h2 className="mt-3 text-2xl font-black">
        {winner ? `${TEAM_LABELS[winner]} كسبوا!` : "تعادل!"}
      </h2>
      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        {["A", "B"].map((key) => (
          <div
            key={key}
            className={cn(
              "rounded-2xl border p-4",
              winner === key ? "border-amber-300/40 bg-amber-300/10" : "border-white/10 bg-black/20",
            )}
          >
            <p className="text-[11px] font-extrabold text-muted-foreground">{TEAM_LABELS[key]}</p>
            <p className="mt-1 text-3xl font-black">{scores[key]}</p>
            <p className="mt-1 text-[10px] text-muted-foreground">{team(key).map((player) => player.name).join(" · ")}</p>
          </div>
        ))}
      </div>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button onClick={onExit} className="rounded-2xl px-5 font-extrabold">لعبة جديدة</Button>
        <Button asChild variant="outline" className="rounded-2xl px-5 font-extrabold">
          <Link to="/party">كل الألعاب</Link>
        </Button>
      </div>
    </div>
  );
}