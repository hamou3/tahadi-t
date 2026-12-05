import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Ghost, ShieldCheck, Users, Vote } from "lucide-react";
import { castSaboteurVote } from "@/lib/saboteur-fns";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function SaboteurVote({ saboteur, roomId, myUserId, onRefresh }) {
  const vote = useServerFn(castSaboteurVote);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  if (!saboteur?.enabled) return null;

  async function handleVote(userId) {
    if (busy || saboteur.myVote) return;
    setBusy(true);
    setMessage("");
    try {
      const result = await vote({ data: { roomId, targetUserId: userId } });
      if (!result?.ok) setMessage(result?.error || "تعذّر تسجيل صوتك.");
      await onRefresh?.();
    } catch {
      setMessage("تعذّر الاتصال بالخادم. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  if (saboteur.revealed) {
    return (
      <div
        className={cn(
          "rounded-3xl border p-6 text-center",
          saboteur.caught ? "border-emerald-400/40 bg-emerald-500/10" : "border-rose-400/40 bg-rose-500/10",
        )}
      >
        <Ghost className={cn("mx-auto h-8 w-8", saboteur.caught ? "text-emerald-300" : "text-rose-300")} />
        <p className="mt-2 text-xs font-bold text-muted-foreground">المخرب السري كان</p>
        <p className="mt-1 text-2xl font-black">{saboteur.saboteurName || "—"}</p>
        <p className={cn("mt-2 text-sm font-extrabold", saboteur.caught ? "text-emerald-300" : "text-rose-300")}>
          {saboteur.caught ? "الفريق اكتشفه ونال مكافأته" : "نجا المخرب دون اكتشاف ونال مكافأته"}
        </p>
        {saboteur.isMe && (
          <p className="mt-2 text-[11px] font-bold text-muted-foreground">
            {saboteur.caught ? "لقد كُشفت هذه المرة." : "أحسنت، لم يشك فيك أحد."}
          </p>
        )}
        {saboteur.candidates?.length > 0 && (
          <ul className="mt-4 space-y-1.5 text-start">
            {saboteur.candidates.map((candidate) => (
              <li
                key={candidate.userId}
                className="flex items-center justify-between rounded-xl bg-black/25 px-3 py-2 text-[11px] font-bold"
              >
                <span className={candidate.isSaboteur ? "text-rose-300" : "text-foreground/80"}>
                  {candidate.name}
                  {candidate.isSaboteur ? " · المخرب" : ""}
                </span>
                <span className="text-muted-foreground">{candidate.votes} صوت</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-rose-400/30 bg-rose-500/[0.07] p-5">
      <p className="flex items-center gap-2 text-sm font-extrabold text-rose-200">
        <Vote className="h-4 w-4" />
        مرحلة كشف المخرب
      </p>
      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
        كان بينكم مخرب سري يعمل على تعطيل فريقه. صوّتوا على اللاعب الذي تشكون فيه، وتُعلن النتيجة بعد تصويت الجميع.
      </p>
      <p className="mt-2 flex items-center gap-1.5 text-[11px] font-bold text-foreground/70">
        <Users className="h-3.5 w-3.5" />
        صوّت {saboteur.votesCount} من {saboteur.votersTotal}
      </p>

      {saboteur.myVote ? (
        <p className="mt-3 flex items-center gap-2 rounded-2xl bg-black/25 px-3 py-2 text-[11px] font-bold text-emerald-300">
          <ShieldCheck className="h-4 w-4" />
          سجّلنا صوتك. بانتظار بقية اللاعبين.
        </p>
      ) : (
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {(saboteur.candidates || [])
            .filter((candidate) => candidate.userId !== myUserId)
            .map((candidate) => (
              <Button
                key={candidate.userId}
                variant="outline"
                disabled={busy}
                onClick={() => handleVote(candidate.userId)}
                className="h-11 justify-start rounded-2xl border-white/10 text-xs font-bold"
              >
                <Ghost className="h-4 w-4" />
                {candidate.name}
              </Button>
            ))}
        </div>
      )}

      {message && (
        <p className="mt-2 rounded-xl bg-black/30 px-3 py-2 text-center text-[11px] font-bold text-rose-200">{message}</p>
      )}
    </div>
  );
}