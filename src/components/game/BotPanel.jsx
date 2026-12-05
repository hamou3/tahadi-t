import { useState } from "react";
import { Bot, Swords, Trash2, UserRoundPlus, Users } from "lucide-react";
import BotAvatar from "@/components/game/BotAvatar";
import { Button } from "@/components/ui/button";
import { BOT_LEVEL_CHOICES, levelLabel } from "@/lib/bot-personas";
import { cn } from "@/lib/utils";

export default function BotPanel({ room, players, busy, onAdd, onFill, onSolo, onClear }) {
  const teamSize = Number(room.teamSize || 2);
  const bots = players.filter((player) => player.isBot);
  const empty = Math.max(0, teamSize * 2 - players.length);
  const unassigned = players.filter((player) => player.team !== "A" && player.team !== "B").length;
  const [level, setLevel] = useState("mixed");
  const [count, setCount] = useState(2);
  const wanted = Math.min(count, Math.max(1, empty));

  return (
    <section className="surface rounded-3xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-extrabold">
          <Bot className="h-4 w-4 text-primary" />
          منافسون افتراضيون
        </p>
        <span className="text-[11px] font-bold text-muted-foreground">
          {bots.length} في الغرفة · {empty} مقعد فارغ
        </span>
      </div>

      <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">
        شخصيات تلعب فعلياً: ترى معلوماتها وحدها، تفكر، وتجيب بنفس قواعد النقاط. أضف منافساً لمواجهته، أو املأ فريقك
        بزملاء افتراضيين.
      </p>

      <div className="mt-4">
        <p className="text-[11px] font-bold text-muted-foreground">مستوى المنافسين</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {BOT_LEVEL_CHOICES.map((choice) => (
            <button
              key={choice.value}
              type="button"
              onClick={() => setLevel(choice.value)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors",
                level === choice.value
                  ? "border-primary/60 bg-primary/15 text-foreground"
                  : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20",
              )}
            >
              {choice.label}
            </button>
          ))}
        </div>
        <p className="mt-1.5 text-[10px] text-muted-foreground">
          {BOT_LEVEL_CHOICES.find((choice) => choice.value === level)?.note}
        </p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-bold text-muted-foreground">العدد</span>
        {[1, 2, 3].map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setCount(option)}
            className={cn(
              "h-9 w-9 rounded-xl border text-xs font-extrabold transition-colors",
              count === option
                ? "border-primary/60 bg-primary/15 text-foreground"
                : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20",
            )}
          >
            {option}
          </button>
        ))}
      </div>

      <Button
        variant="secondary"
        size="sm"
        className="mt-4 h-11 w-full rounded-2xl font-extrabold"
        disabled={busy || (empty === 0 && unassigned === 0)}
        onClick={() => onFill({ level })}
      >
        <Users className="h-4 w-4" />
        {empty > 0
          ? `اكمل الغرفة بمنافسين (${empty} ${empty === 1 ? "مقعد" : "مقاعد"})`
          : "وزّع اللاعبين وأكمل الغرفة"}
      </Button>
      <p className="mt-1.5 text-[10px] text-muted-foreground">
        يوزّع اللاعبين المتبقّين ويضع منافساً افتراضياً في كل مقعد ناقص، ثم تبدأ المباراة فوراً.
      </p>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <Button
          size="sm"
          className="h-11 rounded-2xl font-extrabold"
          disabled={busy || empty === 0}
          onClick={() => onAdd({ count: wanted, level })}
        >
          <UserRoundPlus className="h-4 w-4" />
          أضف {wanted} منافس
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="h-11 rounded-2xl font-extrabold"
          disabled={busy}
          onClick={() => onSolo({ level })}
        >
          <Swords className="h-4 w-4" />
          العب وحدك ضد فريق آلي
        </Button>
      </div>
      <p className="mt-2 text-[10px] leading-relaxed text-muted-foreground">
        «العب وحدك» يرتّب لك مباراة فردية: أنت في فريق، وفريق كامل من المنافسين في المقابل، وترى كل معلومات فريقك.
      </p>

      {bots.length > 0 && (
        <div className="mt-4 rounded-2xl border border-white/10 bg-black/20 p-3">
          <ul className="space-y-2">
            {bots.map((bot) => (
              <li key={bot.id} className="flex items-center gap-2">
                <BotAvatar src={bot.botAvatar} name={bot.name} size="h-8 w-8" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-xs font-extrabold">
                    {bot.name}
                    <span className="rounded-full bg-primary/15 px-1.5 py-0.5 text-[9px] font-bold text-primary">
                      {levelLabel(bot.botLevel)}
                    </span>
                  </p>
                  <p className="truncate text-[10px] text-muted-foreground">{bot.botStyle}</p>
                </div>
              </li>
            ))}
          </ul>
          <Button
            variant="ghost"
            size="sm"
            className="mt-2 w-full rounded-xl text-[11px] font-bold text-rose-300"
            disabled={busy}
            onClick={onClear}
          >
            <Trash2 className="h-3.5 w-3.5" />
            إزالة كل المنافسين
          </Button>
        </div>
      )}
    </section>
  );
}