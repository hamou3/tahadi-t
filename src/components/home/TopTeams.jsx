import { Trophy } from "lucide-react";

// rows: [{ team, players, time, correct }]
export default function TopTeams({ rows = [], title = "أفضل الفرق وأعلى النتائج", compact = false }) {
  return (
    <div className="surface overflow-hidden rounded-3xl">
      <div className="flex items-center justify-between border-b border-white/5 px-5 py-4">
        <div className="flex items-center gap-2">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-amber-400/15 text-amber-300">
            <Trophy className="h-4.5 w-4.5" />
          </span>
          <h3 className="text-base font-extrabold">{title}</h3>
        </div>
        <span className="text-[11px] font-semibold text-muted-foreground">أسرع الفرق</span>
      </div>

      {rows.length === 0 ? (
        <div className="px-5 py-10 text-center text-sm text-muted-foreground">
          لم تُلعب أي مباراة بعد. كن أول فريق يسجّل رقماً قياسياً.
        </div>
      ) : (
        <ul className="divide-y divide-white/5">
          {rows.map((row, index) => (
            <li key={`${row.team}-${index}`} className="flex items-center gap-3 px-4 py-3 sm:px-5">
              <span
                className={
                  "grid h-8 w-8 shrink-0 place-items-center rounded-xl text-sm font-extrabold " +
                  (index === 0
                    ? "bg-amber-400/20 text-amber-300"
                    : index === 1
                      ? "bg-slate-300/15 text-slate-200"
                      : index === 2
                        ? "bg-orange-500/15 text-orange-300"
                        : "bg-white/5 text-muted-foreground")
                }
              >
                {index + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-foreground/90">{row.team}</p>
                {!compact && <p className="text-[11px] text-muted-foreground">{row.players}</p>}
              </div>
              <div className="text-end">
                <p className="text-sm font-extrabold text-primary">{row.time}</p>
                <p className="text-[11px] text-muted-foreground">إجابات صحيحة: {row.correct}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}