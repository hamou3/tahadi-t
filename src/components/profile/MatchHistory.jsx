import { Link } from "@tanstack/react-router";
import { History, Trophy, X } from "lucide-react";
import { formatClock } from "@/lib/answer-utils";
import { cn } from "@/lib/utils";

function formatDay(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("ar-EG", { day: "numeric", month: "short" });
}

export default function MatchHistory({ rows = [] }) {
  return (
    <div className="surface overflow-hidden rounded-3xl">
      <div className="border-b border-white/5 px-5 py-4">
        <h2 className="text-sm font-extrabold">آخر المباريات</h2>
        <p className="mt-0.5 text-[11px] text-muted-foreground">نتيجتك ونقاط خبرتك في كل مباراة</p>
      </div>

      {!rows.length ? (
        <div className="flex flex-col items-center gap-2 px-5 py-10 text-center">
          <History className="h-6 w-6 text-muted-foreground" />
          <p className="text-sm font-bold">لم تلعب أي مباراة بعد</p>
          <p className="text-[11px] text-muted-foreground">ابدأ مباراة لتحصل على خبرتك الأولى</p>
          <Link to="/create" className="mt-2 text-xs font-extrabold text-primary">
            إنشاء غرفة
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-white/5">
          {rows.map((row) => {
            const won = !!row.is_winner;
            const draw = !!row.is_draw;
            return (
              <li key={row.id} className="flex items-center gap-3 px-5 py-3">
                <span
                  className={cn(
                    "grid h-8 w-8 shrink-0 place-items-center rounded-xl",
                    won ? "bg-emerald-500/15 text-emerald-300" : draw ? "bg-amber-400/15 text-amber-300" : "bg-rose-500/15 text-rose-300",
                  )}
                >
                  {won ? <Trophy className="h-4 w-4" /> : <X className="h-4 w-4" />}
                </span>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-extrabold">
                    {won ? "فوز" : draw ? "تعادل" : "خسارة"} · {row.team_label || "فريق"}
                  </p>
                  <p className="mt-0.5 text-[10px] text-muted-foreground">
                    {row.correct_count || 0} من {row.rounds_total || 0} · {formatClock(Number(row.total_time_sec || 0))} · غرفة{" "}
                    {row.room_code || "—"}
                  </p>
                </div>

                <div className="shrink-0 text-end">
                  <p className="text-xs font-extrabold text-primary">+{row.xp_earned || 0}</p>
                  <p className="text-[10px] text-muted-foreground">{formatDay(row.played_at)}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}