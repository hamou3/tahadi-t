import { cn } from "@/lib/utils";

/** شكل المسدس: ٦ غرف، واحدة فيهم مليانة — الضغطات السابقة بتظهر فاضية. */
export default function ShakRevolver({ trigger = 0, liveAt = 1, alive = true, compact }) {
  const chambers = Array.from({ length: 6 }, (_, index) => index + 1);
  const spent = Math.min(trigger, 6);
  const liveShot = trigger >= liveAt;

  return (
    <div className={cn("flex items-center gap-2 rounded-2xl border px-3 py-2", alive ? "border-white/10 bg-white/[0.04]" : "border-rose-400/30 bg-rose-500/10")}>
      <svg viewBox="0 0 64 40" className={compact ? "h-7 w-11" : "h-9 w-14"} aria-hidden="true">
        <path d="M6 10h34a6 6 0 0 1 6 6v6a6 6 0 0 1-6 6H18l-6 8H6z" fill={alive ? "#cbd5e1" : "#7f1d1d"} />
        <circle cx="30" cy="21" r="11" fill={alive ? "#94a3b8" : "#b91c1c"} stroke="#0f172a" strokeWidth="1.5" />
        {chambers.map((slot) => {
          const angle = ((slot - 1) / 6) * Math.PI * 2 - Math.PI / 2;
          const cx = 30 + Math.cos(angle) * 6.5;
          const cy = 21 + Math.sin(angle) * 6.5;
          const used = slot <= spent;
          return (
            <circle
              key={slot}
              cx={cx}
              cy={cy}
              r="1.9"
              fill={used ? (slot === liveAt ? "#ef4444" : "#1f2937") : "#e2e8f0"}
            />
          );
        })}
        <rect x="42" y="14" width="16" height="5" rx="2" fill={alive ? "#94a3b8" : "#7f1d1d"} />
      </svg>
      <div className="leading-tight">
        <p className="text-[10px] font-extrabold text-foreground/70">
          {alive ? `${spent}/6` : "خرج من اللعبة"}
        </p>
        <p className="text-[9px] font-bold text-muted-foreground">{liveShot ? "الطلقة المليانة" : "٥ فاضي وواحدة مليانة"}</p>
      </div>
    </div>
  );
}