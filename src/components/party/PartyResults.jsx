import { Link } from "@tanstack/react-router";
import { Crown, RefreshCw, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PARTY_MODES, partyModeTitle } from "@/components/party/mode-meta";
import { cn } from "@/lib/utils";

export default function PartyResults({ state }) {
  const { party, players } = state;
  const winner = party.scoreA === party.scoreB ? "" : party.scoreA > party.scoreB ? "A" : "B";
  const winnerName = winner ? party.teamNames[winner] : "";
  const winnerPlayers = winner ? players.filter((player) => player.team === winner) : [];

  return (
    <main className="mx-auto max-w-2xl px-4 pb-24 pt-8">
      <div className="relative overflow-hidden rounded-[32px] border border-white/10 bg-white/[0.02] p-7 text-center">
        <div className="aurora opacity-60" />
        <div className="relative">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-amber-400/15 text-amber-200">
            <Trophy className="h-7 w-7" />
          </span>
          <h1 className="mt-4 text-3xl font-black">
            {winner ? `${winnerName} كسبوا!` : "تعادل مثير"}
          </h1>
          <p className="mt-1 text-[11px] font-bold text-muted-foreground">
            {partyModeTitle(party.mode)} · {party.rounds} {PARTY_MODES[party.mode]?.unit || "جولات"}
          </p>

          <div className="mt-6 grid grid-cols-2 gap-3">
            {["A", "B"].map((team) => (
              <div
                key={team}
                className={cn(
                  "rounded-2xl border p-4",
                  team === "A" ? "border-violet-400/25 bg-violet-400/[0.07]" : "border-sky-400/25 bg-sky-400/[0.07]",
                  winner === team && "ring-1 ring-white/20",
                )}
              >
                <p className="truncate text-[11px] font-extrabold text-foreground/70">{party.teamNames[team]}</p>
                <p className="mt-1 font-mono text-4xl font-black tabular-nums">
                  {team === "A" ? party.scoreA : party.scoreB}
                </p>
              </div>
            ))}
          </div>

          {winnerPlayers.length ? (
            <div className="mt-5 flex flex-wrap justify-center gap-1.5">
              {winnerPlayers.map((player) => (
                <span
                  key={player.id}
                  className="flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 text-[10px] font-bold"
                >
                  <Crown className="h-3 w-3 text-amber-200" />
                  {player.name}
                </span>
              ))}
            </div>
          ) : null}

          <div className="mt-7 flex flex-wrap justify-center gap-2">
            <Button asChild className="rounded-2xl px-5 font-extrabold">
              <Link to="/party">
                <RefreshCw className="h-4 w-4" />
                لعبة جديدة
              </Link>
            </Button>
            <Button asChild variant="outline" className="rounded-2xl px-5 font-extrabold">
              <Link to="/">الرئيسية</Link>
            </Button>
          </div>
        </div>
      </div>
    </main>
  );
}