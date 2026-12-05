import { useEffect, useState } from "react";
import { CircleCheck, Clock, Send, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function AnswerPanel({ round, teamSize, onSubmit, busy, solved, feedback }) {
  const [value, setValue] = useState("");

  useEffect(() => {
    setValue("");
  }, [round.index]);

  if (solved) {
    return (
      <div className="rounded-3xl border border-emerald-400/30 bg-emerald-500/10 p-6 text-center">
        <CircleCheck className="mx-auto h-7 w-7 text-emerald-400" />
        <p className="mt-2 text-base font-extrabold text-emerald-300">أحسنتم! حلّ فريقكم هذه الجولة</p>
        <p className="mt-1 text-xs text-muted-foreground">بانتظار انتهاء وقت الجولة أو حل الفريق المنافس.</p>
      </div>
    );
  }

  if (round.canAnswer === false) {
    return (
      <div className="surface rounded-3xl p-6 text-center">
        <UserRound className="mx-auto h-7 w-7 text-primary" />
        <p className="mt-2 text-base font-extrabold">الدور على {round.responderName}</p>
        <p className="mt-1 text-xs text-muted-foreground">
          لاعب واحد فقط يرسل إجابة الفريق في هذه الجولة. شاركوه ما لديكم من معلومات.
        </p>
      </div>
    );
  }

  if (round.attemptsLeft === 0) {
    return (
      <div className="rounded-3xl border border-amber-400/30 bg-amber-400/10 p-6 text-center">
        <Clock className="mx-auto h-7 w-7 text-amber-300" />
        <p className="mt-2 text-base font-extrabold text-amber-200">استنفد فريقكم محاولات هذه الجولة</p>
        <p className="mt-1 text-xs text-muted-foreground">ستنتقل الجولة تلقائياً عند انتهاء الوقت.</p>
      </div>
    );
  }

  if (round.answerType === "player") {
    return (
      <div className="surface rounded-3xl p-5">
        <p className="text-sm font-extrabold">أي لاعب لديه المختلف؟</p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {Array.from({ length: teamSize }).map((_, index) => (
            <Button
              key={index}
              variant="outline"
              disabled={busy}
              onClick={() => onSubmit(String(index + 1))}
              className="h-14 rounded-2xl border-white/10 text-base font-extrabold"
            >
              اللاعب {index + 1}
            </Button>
          ))}
        </div>
        {feedback?.correct === false && (
          <p className="mt-3 text-center text-xs font-bold text-rose-300">
            إجابة خاطئة. أضيف وقت جزائي {feedback.penalty} ثانية.
          </p>
        )}
        <p className="mt-3 text-center text-[11px] text-muted-foreground">
          المحاولات المتبقية: {round.attemptsLeft} من {round.maxAttempts}
        </p>
      </div>
    );
  }

  const numeric = round.answerType === "number";

  return (
    <div className="surface rounded-3xl p-5">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!value.trim() || busy) return;
          onSubmit(value.trim());
        }}
      >
        <label htmlFor="answer" className="text-sm font-extrabold">
          إجابة فريقكم
        </label>
        <div className="mt-3 flex gap-2">
          <Input
            id="answer"
            value={value}
            onChange={(event) => setValue(numeric ? event.target.value.replace(/[^0-9٠-٩-]/g, "") : event.target.value)}
            inputMode={numeric ? "numeric" : "text"}
            placeholder={numeric ? "اكتب الناتج بالأرقام" : "اكتب الإجابة"}
            className="h-14 rounded-2xl border-white/10 bg-black/40 text-center text-lg font-bold"
            autoComplete="off"
          />
          <Button type="submit" disabled={busy || !value.trim()} className="h-14 rounded-2xl px-6 font-extrabold">
            <Send className="h-4 w-4" />
            إرسال
          </Button>
        </div>
      </form>

      {feedback?.correct === false && (
        <p className="mt-3 rounded-xl bg-destructive/15 px-3 py-2 text-center text-xs font-bold text-rose-300">
          إجابة خاطئة. أضيف وقت جزائي {feedback.penalty} ثانية إلى زمن فريقكم.
        </p>
      )}
      <p className="mt-3 text-center text-[11px] text-muted-foreground">
        المحاولات المتبقية: {round.attemptsLeft} من {round.maxAttempts} ·{" "}
        {round.responderName ? `الإجابة من نصيب ${round.responderName}` : "أي لاعب في فريقك يمكنه الإرسال"}
      </p>
    </div>
  );
}