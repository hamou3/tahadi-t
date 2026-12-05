import { useEffect, useState } from "react";
import { Eye, Lock, UserRound } from "lucide-react";
import { Image } from "@/components/ui/image";
import { cn } from "@/lib/utils";

export default function PieceCard({ round, me, offsetMs = 0 }) {
  const revealUntilMs =
    round.revealSeconds > 0
      ? new Date(round.endsAt).getTime() - round.durationSec * 1000 + round.revealSeconds * 1000
      : 0;
  const [hidden, setHidden] = useState(false);
  const [left, setLeft] = useState(0);

  useEffect(() => {
    if (!revealUntilMs) {
      setHidden(false);
      setLeft(0);
      return;
    }
    const tick = () => {
      const remaining = Math.ceil((revealUntilMs - (Date.now() + offsetMs)) / 1000);
      setLeft(Math.max(0, remaining));
      setHidden(remaining <= 0);
    };
    tick();
    const id = setInterval(tick, 400);
    return () => clearInterval(id);
  }, [revealUntilMs, offsetMs, round.index]);

  const sabotageUntilMs = round.pieceHiddenUntil ? new Date(round.pieceHiddenUntil).getTime() : 0;
  const [sabotageLeft, setSabotageLeft] = useState(0);

  useEffect(() => {
    if (!sabotageUntilMs) {
      setSabotageLeft(0);
      return;
    }
    const tick = () => {
      const remaining = Math.ceil((sabotageUntilMs - (Date.now() + offsetMs)) / 1000);
      setSabotageLeft(Math.max(0, remaining));
    };
    tick();
    const id = setInterval(tick, 400);
    return () => clearInterval(id);
  }, [sabotageUntilMs, offsetMs, round.index]);

  const blackedOut = sabotageLeft > 0;
  const pieces = Array.isArray(round.pieces) && round.pieces.length ? round.pieces : round.piece ? [round.piece] : [];

  if (!pieces.length) {
    return (
      <div className="surface rounded-3xl p-6 text-center text-sm text-muted-foreground">
        لا توجد معلومات خاصة لهذه الجولة.
      </div>
    );
  }

  return (
    <div className="surface rounded-3xl p-5">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-xs font-extrabold text-secondary">
          <Eye className="h-4 w-4" />
          {round.soloTeam ? "كل معلومات فريقك" : "معلوماتك الخاصة فقط"}
        </p>
        <span className="flex items-center gap-1.5 rounded-full bg-white/5 px-2.5 py-1 text-[11px] font-bold text-foreground/80">
          <UserRound className="h-3 w-3" />
          {round.soloTeam ? "أنت وحدك في الفريق" : `أنت اللاعب رقم ${me.slot}`}
        </span>
      </div>

      <div className="relative mt-4 space-y-2">
        {pieces.map((piece, index) => (
          <div
            key={`piece-${index}`}
            className={cn(
              "overflow-hidden rounded-2xl border border-white/10 bg-black/40 p-4",
              (hidden || blackedOut) && "pointer-events-none select-none blur-xl",
            )}
          >
            {round.pieceType === "image" ? (
              <Image
                src={piece}
                alt="معلومتك الخاصة في هذه الجولة"
                className="mx-auto max-h-64 w-full rounded-xl object-contain"
                fittingType="fit"
              />
            ) : (
              <p className="whitespace-pre-line text-center text-lg font-extrabold leading-relaxed text-foreground">
                {piece}
              </p>
            )}
            {pieces.length > 1 && (
              <p className="mt-2 text-center text-[10px] font-bold text-muted-foreground">
                معلومة {index + 1} من {pieces.length}
              </p>
            )}
          </div>
        ))}

        {(hidden || blackedOut) && (
          <div className="absolute inset-0 grid place-items-center rounded-2xl bg-black/60">
            <div className="flex flex-col items-center gap-2 text-center">
              <Lock className="h-6 w-6 text-muted-foreground" />
              <p className="text-sm font-extrabold">{blackedOut ? "تعرّضت معلوماتك للتخريب" : "انتهى وقت العرض"}</p>
              <p className="text-[11px] text-muted-foreground">
                {blackedOut ? `تعود معلوماتك بعد ${sabotageLeft} ثانية` : "اعتمد على ما حفظته وشاركه مع فريقك"}
              </p>
            </div>
          </div>
        )}
      </div>

      {revealUntilMs > 0 && !hidden && (
        <p className="mt-3 text-center text-[11px] font-bold text-amber-300">احفظ معلوماتك — تختفي بعد {left} ثانية</p>
      )}
      <p className="mt-3 text-center text-[11px] text-muted-foreground">
        {round.soloTeam
          ? "أنت وحدك في هذا الفريق، لذلك تصل إليك معلومات الفريق كاملة."
          : "لا يمكن لأي لاعب آخر رؤية هذه المعلومات. صفها لزملائك بالكلام."}
      </p>
    </div>
  );
}