import { Ghost } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function SaboteurPanel({ saboteur, busy, message, onSabotage }) {
  if (!saboteur?.enabled || !saboteur.isMe) return null;

  return (
    <div className="rounded-3xl border border-rose-400/30 bg-rose-500/10 p-5">
      <p className="flex items-center gap-2 text-sm font-extrabold text-rose-200">
        <Ghost className="h-4 w-4" />
        أنت المخرب السري
      </p>
      <p className="mt-1 text-[11px] leading-relaxed text-rose-100/80">
        أعمِ معلومات أحد زملائك ١٢ ثانية ليضيع فريقك، ولا تدع أحداً يشك فيك. تخريب واحد في كل جولة و٣ في المباراة، وفي
        النهاية يصوّت الجميع على هويتك.
      </p>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {(saboteur.teammates || []).map((mate) => (
          <Button
            key={mate.id}
            variant="outline"
            disabled={busy || !saboteur.canSabotage}
            onClick={() => onSabotage(mate.id)}
            className="h-11 justify-start rounded-2xl border-rose-400/30 bg-black/20 text-xs font-bold"
          >
            <Ghost className="h-4 w-4" />
            تعمية معلومات {mate.name}
          </Button>
        ))}
      </div>

      {!(saboteur.teammates || []).length && (
        <p className="mt-2 text-[11px] text-rose-100/70">لا يوجد زملاء بشريون في فريقك الآن.</p>
      )}
      {saboteur.used >= 3 && (
        <p className="mt-2 text-[11px] font-bold text-rose-200">استنفدت عمليات التخريب في هذه المباراة.</p>
      )}
      {message && <p className="mt-2 rounded-xl bg-black/30 px-3 py-2 text-[11px] font-bold text-rose-200">{message}</p>}
    </div>
  );
}