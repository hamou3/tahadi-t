import { cn } from "@/lib/utils";

/** آخر التخمينات المكتوبة في دور رسم أو شرح. */
export default function GuessFeed({ guesses, reveal }) {
  if (!guesses.length) {
    return <p className="text-[11px] text-muted-foreground">لسه مفيش تخمينات… ابدأوا!</p>;
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {guesses.slice(-10).map((guess) => {
        const right = reveal && guess.isCorrect;
        return (
          <span
            key={guess.id}
            className={cn(
              "rounded-full border px-2.5 py-1 text-[11px] font-bold",
              right
                ? "border-emerald-400/40 bg-emerald-400/15 text-emerald-200"
                : "border-white/10 bg-white/[0.04] text-foreground/70",
            )}
          >
            {guess.name}: {guess.value}
          </span>
        );
      })}
    </div>
  );
}