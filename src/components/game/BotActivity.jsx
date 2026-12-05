import { Bot, CircleCheck, CircleX, Loader2 } from "lucide-react";
import BotAvatar from "@/components/game/BotAvatar";
import { levelLabel } from "@/lib/bot-personas";
import { TEAM_META } from "@/components/game/team-meta";
import { cn } from "@/lib/utils";

export default function BotActivity({ bots, meTeam }) {
  if (!bots?.length) return null;

  return (
    <div className="surface rounded-3xl p-4">
      <p className="flex items-center gap-2 text-xs font-extrabold text-secondary">
        <Bot className="h-4 w-4" />
        حركة المنافسين الافتراضيين
      </p>
      <ul className="mt-3 space-y-2">
        {bots.map((bot) => {
          const answered = bot.status === "answered";
          return (
            <li key={bot.id} className="flex items-center gap-2 rounded-xl bg-black/25 px-2.5 py-2">
              <BotAvatar src={bot.avatar} name={bot.name} size="h-7 w-7" />
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 truncate text-[11px] font-extrabold">
                  {bot.name}
                  <span className="rounded-full bg-white/5 px-1.5 py-0.5 text-[9px] font-bold text-muted-foreground">
                    {levelLabel(bot.level)}
                  </span>
                  <span className={cn("h-1.5 w-1.5 rounded-full", TEAM_META[bot.team]?.dot || "bg-white/20")} />
                </p>
                {answered && bot.answer ? (
                  <p className="truncate text-[10px] text-muted-foreground">أجاب: {bot.answer}</p>
                ) : null}
              </div>
              {!answered ? (
                <span className="flex shrink-0 items-center gap-1 text-[10px] font-bold text-amber-300">
                  <Loader2 className="h-3 w-3 animate-spin" />
                  يفكر…
                </span>
              ) : bot.correct ? (
                <span className="flex shrink-0 items-center gap-1 text-[10px] font-bold text-emerald-300">
                  <CircleCheck className="h-3.5 w-3.5" />
                  صحيحة
                </span>
              ) : (
                <span className="flex shrink-0 items-center gap-1 text-[10px] font-bold text-rose-300">
                  <CircleX className="h-3.5 w-3.5" />
                  خاطئة
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {bots.some((bot) => bot.team === meTeam) && (
        <p className="mt-2 text-[10px] text-muted-foreground">زملاؤك الافتراضيون يشاركون معلوماتهم ويحاولون معك.</p>
      )}
    </div>
  );
}