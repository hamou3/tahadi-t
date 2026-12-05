import { Hourglass, Lightbulb, RefreshCw, Search, Sparkles, Zap } from "lucide-react";
import { POWER_META } from "@/lib/powers";
import { cn } from "@/lib/utils";

const ICONS = { freeze: Hourglass, hint: Lightbulb, reveal: Search, attempt: RefreshCw, double: Zap };

export default function PowerPanel({ powers, round, solved, busy, message, onUse }) {
  const allowed = POWER_META.filter((item) => (powers.allowed || []).includes(item.key));
  if (!allowed.length) return null;

  return (
    <div className="surface rounded-3xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-sm font-extrabold">
          <Sparkles className="h-4 w-4 text-primary" />
          القدرات الخاصة
        </p>
        <span className="rounded-full bg-white/5 px-2.5 py-1 text-[10px] font-bold text-muted-foreground">
          قدرة واحدة لكل فريق في الجولة
        </span>
      </div>

      {round.hint ? (
        <div className="mt-3 rounded-2xl border border-secondary/30 bg-secondary/10 px-4 py-3 text-xs font-bold leading-relaxed text-secondary">
          تلميح فريقكم: {round.hint}
        </div>
      ) : null}

      {round.hiddenInfo ? (
        <div className="mt-2 rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3 text-xs font-bold leading-relaxed text-primary">
          معلومة مخفية: {round.hiddenInfo}
        </div>
      ) : null}

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {allowed.map((item) => {
          const used = (powers.used || []).includes(item.key);
          const usedRound = powers.roundUsed === item.key;
          const locked = used || (!!powers.roundUsed && !usedRound) || !!solved;
          const Icon = ICONS[item.key] || Sparkles;
          return (
            <button
              key={item.key}
              type="button"
              disabled={locked || busy}
              onClick={() => onUse(item.key)}
              className={cn(
                "rounded-2xl border p-3 text-start transition-colors",
                locked
                  ? "cursor-not-allowed border-white/5 bg-white/[0.01] opacity-45"
                  : "border-white/10 bg-black/30 hover:border-primary/50",
              )}
            >
              <span className="flex items-center gap-2 text-xs font-extrabold">
                <Icon className="h-4 w-4 text-primary" />
                {item.title}
                {used ? (
                  <span className="ms-auto rounded-full bg-white/10 px-2 py-0.5 text-[9px] font-bold">مستخدمة</span>
                ) : null}
              </span>
              <span className="mt-1 block text-[10px] leading-relaxed text-muted-foreground">{item.desc}</span>
            </button>
          );
        })}
      </div>

      {message ? (
        <p className="mt-3 rounded-xl bg-destructive/15 px-3 py-2 text-center text-[11px] font-bold text-rose-300">
          {message}
        </p>
      ) : null}
    </div>
  );
}