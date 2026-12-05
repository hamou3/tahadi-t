import { useState } from "react";
import { ArrowLeftRight, Crown, UserMinus } from "lucide-react";
import PlayerName from "@/components/game/PlayerName";
import { TEAM_META } from "@/components/game/team-meta";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export default function TeamCard({
  team,
  players,
  teamSize,
  isHost,
  busy,
  otherFull,
  onMove,
  onCaptain,
  teamName,
  canName,
  locked,
  onName,
}) {
  const meta = TEAM_META[team];
  const captain = players.find((player) => player.isCaptain);
  const [draft, setDraft] = useState("");

  async function handleSave(event) {
    event.preventDefault();
    const value = draft.trim();
    if (value.length < 2) return;
    await onName?.(value);
    setDraft("");
  }

  return (
    <div className={cn("rounded-3xl border p-5", meta.box)}>
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className={cn("h-2.5 w-2.5 shrink-0 rounded-full", meta.dot)} />
          <p className="truncate text-sm font-extrabold">{teamName || meta.label}</p>
          {locked ? (
            <span className="shrink-0 rounded-full bg-amber-400/15 px-2 py-0.5 text-[10px] font-bold text-amber-200">
              تيم مسجّل
            </span>
          ) : null}
        </div>
        <span className="shrink-0 text-[11px] font-bold text-muted-foreground">
          {players.length}/{teamSize}
        </span>
      </div>
      {teamName && teamName !== meta.label ? (
        <p className="mt-0.5 text-[10px] font-semibold text-muted-foreground">{meta.label}</p>
      ) : (
        <p className="mt-1 text-[11px] font-semibold text-muted-foreground">
          {captain ? `القائد: ${captain.name}` : "لم يُختَر قائد بعد"}
        </p>
      )}

      {canName ? (
        <form onSubmit={handleSave} className="mt-3 flex items-center gap-2">
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value.slice(0, 20))}
            placeholder="اسم فريقكم (اختياري)"
            maxLength={20}
            className="h-9 rounded-xl border-white/10 bg-black/30 text-xs font-semibold"
          />
          <Button
            type="submit"
            size="sm"
            disabled={busy || draft.trim().length < 2}
            className="h-9 shrink-0 rounded-xl text-[11px] font-extrabold"
          >
            حفظ
          </Button>
        </form>
      ) : null}

      <ul className="mt-4 space-y-2">
        {Array.from({ length: teamSize }).map((_, index) => {
          const player = players.find((entry) => Number(entry.slot) === index + 1);
          if (!player) {
            return (
              <li
                key={`empty-${team}-${index}`}
                className="flex items-center gap-2 rounded-xl border border-dashed border-white/10 px-3 py-2.5 text-xs text-muted-foreground"
              >
                <span className="grid h-6 w-6 place-items-center rounded-lg bg-white/5 text-[11px] font-bold">
                  {index + 1}
                </span>
                مقعد فارغ
              </li>
            );
          }
          return (
            <li
              key={player.id}
              className="flex items-center justify-between gap-2 rounded-xl bg-black/30 px-3 py-2.5"
            >
              <span className="flex min-w-0 items-center gap-2">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-white/5 text-[11px] font-bold">
                  {index + 1}
                </span>
                <PlayerName player={player} />
              </span>
              {isHost && (
                <span className="flex shrink-0 items-center">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-lg"
                    aria-label="تعيين قائداً للفريق"
                    disabled={busy}
                    onClick={() => onCaptain(player.id)}
                  >
                    <Crown
                      className={cn("h-3.5 w-3.5", player.isCaptain ? "text-amber-300" : "text-muted-foreground/60")}
                    />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-lg"
                    aria-label="نقل إلى الفريق الآخر"
                    disabled={busy || otherFull}
                    onClick={() => onMove(player.id, team === "A" ? "B" : "A")}
                  >
                    <ArrowLeftRight className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7 rounded-lg"
                    aria-label="إخراج من الفريق"
                    disabled={busy}
                    onClick={() => onMove(player.id, "none")}
                  >
                    <UserMinus className="h-3.5 w-3.5" />
                  </Button>
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}