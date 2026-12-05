import { Check, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";

/** لوحة تحكيم المضيف: اعتماد إجابة صحيحة لم يلتقطها النظام. */
export default function JudgePanel({ guesses, busy, onJudge }) {
  const pending = guesses.filter((guess) => !guess.isCorrect).slice(-4);
  if (!pending.length) return null;
  return (
    <div className="mt-3 rounded-2xl border border-amber-300/20 bg-amber-300/[0.06] p-3">
      <p className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-200">
        <ShieldCheck className="h-3.5 w-3.5" />
        تحكيم المضيف — اعتمد الإجابة الصح لو النظام ما التقطهاش
      </p>
      <div className="mt-2 space-y-1.5">
        {pending.map((guess) => (
          <div key={guess.id} className="flex items-center gap-2 text-[11px] font-bold">
            <span className="min-w-0 flex-1 truncate text-foreground/80">
              {guess.name}: «{guess.value}»
            </span>
            <Button
              size="sm"
              variant="secondary"
              className="h-7 rounded-lg px-2 text-[10px] font-extrabold"
              disabled={busy}
              onClick={() => onJudge(guess.id, true)}
            >
              <Check className="h-3 w-3" />
              صح
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="h-7 rounded-lg px-2 text-[10px] font-bold text-muted-foreground"
              disabled={busy}
              onClick={() => onJudge(guess.id, false)}
            >
              <X className="h-3 w-3" />
              تجاهل
            </Button>
          </div>
        ))}
      </div>
    </div>
  );
}