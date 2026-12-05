import { Brain, Crown, Flame, Gem, Lock, Medal, Sparkles, Trophy, Users } from "lucide-react";
import { ACHIEVEMENTS } from "@/lib/progression";
import { cn } from "@/lib/utils";

const ICONS = {
  trophy: Trophy,
  flame: Flame,
  crown: Crown,
  brain: Brain,
  gem: Gem,
  medal: Medal,
  sparkles: Sparkles,
  users: Users,
};

export default function AchievementGrid({ earned = [] }) {
  const unlocked = new Set(earned || []);

  return (
    <div className="surface rounded-3xl p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-extrabold">الإنجازات</h2>
        <span className="text-[11px] font-bold text-muted-foreground">
          {unlocked.size} من {ACHIEVEMENTS.length}
        </span>
      </div>
      <p className="mt-0.5 text-[11px] text-muted-foreground">تُمنح تلقائياً بعد المباريات، ولا يمكن تعديلها يدوياً</p>

      <ul className="mt-4 grid gap-2 sm:grid-cols-2">
        {ACHIEVEMENTS.map((entry) => {
          const Icon = ICONS[entry.icon] || Trophy;
          const isOpen = unlocked.has(entry.id);
          return (
            <li
              key={entry.id}
              className={cn(
                "flex items-start gap-3 rounded-2xl border px-3 py-3",
                isOpen ? "border-primary/40 bg-primary/10" : "border-white/10 bg-black/20",
              )}
            >
              <span
                className={cn(
                  "grid h-9 w-9 shrink-0 place-items-center rounded-xl",
                  isOpen ? "bg-primary/20 text-primary" : "bg-white/5 text-muted-foreground",
                )}
              >
                {isOpen ? <Icon className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              </span>
              <div className="min-w-0">
                <p className={cn("text-xs font-extrabold", isOpen ? "text-foreground" : "text-muted-foreground")}>
                  {entry.title}
                </p>
                <p className="mt-0.5 text-[10px] leading-relaxed text-muted-foreground">{entry.description}</p>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}