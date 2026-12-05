import { Trophy, TrendingDown } from "lucide-react";
import BotAvatar from "@/components/game/BotAvatar";
import { levelLabel } from "@/lib/bot-personas";
import { formatClock } from "@/lib/answer-utils";
import { cn } from "@/lib/utils";

export default function BotResults({ bots }) {
  if (!bots?.length) return null;

  return (
    <div className="surface overflow-hidden rounded-3xl">
      <div className="border-b border-white/5 px-5 py-4">
        <h2 className="text-sm font-extrabold">ملخص أداء المنافسين الافتراضيين</h2>
        <p className="mt-0.5 text-[11px] text-muted-foreground">
          نفس قواعد النقاط للاعبين البشريين: إجابات صحيحة، أخطاء، وزمن حل
        </p>
      </div>
      <ul className="divide-y divide-white/5">
        {bots.map((bot) => (
          <li key={`${bot.name}-${bot.team}`} className="flex items-center gap-3 px-5 py-3">
            <BotAvatar src={bot.avatar} name={bot.name} size="h-10 w-10" />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-sm font-extrabold">
                {bot.name}
                <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[9px] font-bold text-primary">
                  {levelLabel(bot.level)}
                </span>
              </p>
              <p className="truncate text-[10px] text-muted-foreground">
                {bot.style || bot.teamLabel}
              </p>
            </div>
            <div className="text-end">
              <p className="text-[11px] font-extrabold text-emerald-300">
                {bot.correct} صحيحة · {bot.wrong} خاطئة
              </p>
              <p className="text-[10px] text-muted-foreground">
                زمن الحل {formatClock(bot.time)} ·{" "}
                <span className={cn("font-bold", bot.win ? "text-emerald-300" : "text-rose-300")}>
                  {bot.win ? "فوز" : "خسارة"}
                </span>
              </p>
            </div>
            {bot.win ? (
              <Trophy className="h-4 w-4 shrink-0 text-amber-300" />
            ) : (
              <TrendingDown className="h-4 w-4 shrink-0 text-muted-foreground/60" />
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}