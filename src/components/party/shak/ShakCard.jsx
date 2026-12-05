import { cn } from "@/lib/utils";

const RED_SUITS = new Set(["♥", "♦"]);

/** كارت كوتشينة: يظهر الوش أو الضهر، وبيتحدد لو مختار. */
export default function ShakCard({ card, hidden, selected, onClick, small }) {
  if (hidden || !card) {
    return (
      <div
        className={cn(
          "grid place-items-center rounded-xl border border-violet-400/30 bg-gradient-to-br from-violet-600/40 to-indigo-800/60 shadow-inner",
          small ? "h-14 w-10" : "h-20 w-14",
        )}
      >
        <span className="text-lg text-violet-200">✦</span>
      </div>
    );
  }

  const suit = card.slice(-1);
  const rank = card.slice(0, -1);
  const red = RED_SUITS.has(suit);

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      className={cn(
        "relative grid place-items-center rounded-xl border bg-white text-start shadow-md transition-all",
        small ? "h-14 w-10" : "h-20 w-14",
        red ? "text-rose-600" : "text-slate-900",
        selected ? "border-primary ring-2 ring-primary -translate-y-2" : "border-slate-300",
        onClick ? "hover:-translate-y-1" : "",
      )}
    >
      <span className={cn("absolute right-1 top-0.5 font-black leading-none", small ? "text-[10px]" : "text-xs")}>
        {rank}
      </span>
      <span className={cn("font-black leading-none", small ? "text-base" : "text-2xl")}>{suit}</span>
      <span className={cn("absolute bottom-0.5 left-1 rotate-180 font-black leading-none", small ? "text-[10px]" : "text-xs")}>
        {rank}
      </span>
    </button>
  );
}