import { Check, Loader2, RefreshCw, X } from "lucide-react";
import { challengeLabel, difficultyLabel } from "@/components/game/labels";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const DIFFICULTY_STYLES = {
  easy: "border-emerald-400/30 text-emerald-300",
  medium: "border-amber-400/30 text-amber-200",
  hard: "border-orange-400/30 text-orange-300",
  expert: "border-rose-400/30 text-rose-300",
};

const STATUS_LABELS = { pending: "بانتظار المراجعة", approved: "مقبول", rejected: "مرفوض" };

export default function GeneratedChallengeCard({
  challenge,
  solution,
  busy,
  showActions,
  canApprove = true,
  onApprove,
  onReject,
  onRegenerate,
}) {
  const status = challenge.review_status || "pending";
  const pieces = Array.isArray(solution?.pieces) ? solution.pieces : [];

  return (
    <li className="surface space-y-3 rounded-2xl p-4">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-sm font-extrabold">{challenge.title}</p>
        <Badge variant="secondary" className="rounded-full text-[10px] font-bold">
          {challengeLabel(challenge.type)}
        </Badge>
        <Badge
          variant="outline"
          className={cn("rounded-full text-[10px]", DIFFICULTY_STYLES[challenge.difficulty] || DIFFICULTY_STYLES.medium)}
        >
          {difficultyLabel(challenge.difficulty)}
        </Badge>
        <Badge variant="outline" className="rounded-full border-white/15 text-[10px] text-muted-foreground">
          {STATUS_LABELS[status] || STATUS_LABELS.pending}
        </Badge>
        <span className="text-[10px] text-muted-foreground">استُخدم {Number(challenge.times_used || 0)} مرة</span>
      </div>

      <p className="text-[11px] leading-relaxed text-muted-foreground">{challenge.prompt}</p>

      <div className="space-y-1.5">
        {pieces.map((piece, index) => (
          <div key={index} className="rounded-xl bg-black/30 px-3 py-2">
            <p className="text-[10px] font-bold text-primary/80">اللاعب {index + 1}</p>
            <p className="mt-0.5 text-[11px] leading-relaxed text-foreground/85">{piece}</p>
          </div>
        ))}
      </div>

      <div className="rounded-xl border border-emerald-400/20 bg-emerald-500/[0.07] px-3 py-2">
        <p className="text-[10px] font-bold text-emerald-300">الإجابة المحفوظة في الخادم</p>
        <p className="text-sm font-extrabold text-emerald-200">{solution?.answer || "—"}</p>
        {challenge.ai_notes && (
          <p className="mt-1 text-[10px] leading-relaxed text-muted-foreground">منطق الحل: {challenge.ai_notes}</p>
        )}
      </div>

      {showActions && (
        <div className="flex flex-wrap gap-2">
          {canApprove && (
            <Button size="sm" className="rounded-full font-bold" disabled={!!busy} onClick={() => onApprove(challenge.id)}>
              {busy === `approve:${challenge.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Check className="h-3.5 w-3.5" />}
              قبول
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            className="rounded-full font-bold"
            disabled={!!busy}
            onClick={() => onRegenerate(challenge.id)}
          >
            {busy === `regenerate:${challenge.id}` ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <RefreshCw className="h-3.5 w-3.5" />
            )}
            إعادة توليد
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="rounded-full font-bold text-rose-300 hover:bg-rose-500/10 hover:text-rose-200"
            disabled={!!busy}
            onClick={() => onReject(challenge.id)}
          >
            {busy === `reject:${challenge.id}` ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <X className="h-3.5 w-3.5" />}
            رفض
          </Button>
        </div>
      )}
    </li>
  );
}