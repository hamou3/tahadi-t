import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export default function Timer({ endsAt, offsetMs = 0, onExpire, className }) {
  const [now, setNow] = useState(() => Date.now() + offsetMs);
  const fired = useRef(false);

  useEffect(() => {
    fired.current = false;
    setNow(Date.now() + offsetMs);
    const id = setInterval(() => setNow(Date.now() + offsetMs), 250);
    return () => clearInterval(id);
  }, [endsAt, offsetMs]);

  const endMs = endsAt ? new Date(endsAt).getTime() : 0;
  const remaining = Math.max(0, Math.ceil((endMs - now) / 1000));

  useEffect(() => {
    if (!endsAt) return undefined;
    if (remaining > 0) {
      fired.current = false;
      return undefined;
    }
    if (!fired.current) {
      fired.current = true;
      onExpire?.();
    }
    // إعادة المحاولة كل ٦ ثوانٍ حتى تُغلق الجولة فعلاً، لتغطية انقطاع الشبكة.
    const id = setInterval(() => onExpire?.(), 6000);
    return () => clearInterval(id);
  }, [remaining, endsAt, onExpire]);

  const minutes = String(Math.floor(remaining / 60)).padStart(2, "0");
  const seconds = String(remaining % 60).padStart(2, "0");
  const urgent = remaining <= 10;

  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-2xl px-4 py-2 font-mono text-xl font-extrabold tabular-nums transition-colors",
        urgent ? "animate-pulse bg-destructive/20 text-rose-300" : "bg-primary/15 text-primary",
        className,
      )}
    >
      <span dir="ltr">
        {minutes}:{seconds}
      </span>
      {urgent && remaining > 0 && (
        <span className="font-body text-[10px] font-extrabold text-rose-200">الوقت ينفد</span>
      )}
    </div>
  );
}