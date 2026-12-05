import { Gavel } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function RefereePanel({ room, players, me, busy, onToggle, onPick }) {
  const referee = players.find((player) => player.isReferee) || null;
  const enabled = !!referee;
  const candidates = players.filter((player) => !player.isBot);
  const locked = room.status !== "waiting";

  if (!me.isHost && !enabled) return null;

  return (
    <div className="rounded-3xl border border-amber-400/25 bg-amber-400/[0.05] p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-sm font-extrabold">
            <Gavel className="h-4 w-4 text-amber-300" />
            وضع الحكم
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            اختياري: الحكم عضو إضافي في الغرفة لا يُحسب ضمن الفريقين ولا يحصل على نقاط. يرى تفاصيل اللغز والإجابة
            الصحيحة ويضبط انتقال الجولات.
          </p>
        </div>
        {me.isHost && !locked && (
          <Switch
            checked={enabled}
            disabled={busy}
            onCheckedChange={onToggle}
            aria-label="تفعيل وضع الحكم"
          />
        )}
      </div>

      {enabled && (
        <div className="mt-4 space-y-3">
          <p className="flex items-center gap-2 text-[11px] font-bold text-amber-200">
            <Gavel className="h-3.5 w-3.5" />
            الحكم: {referee.name}
            {referee.isMe ? " (أنت)" : ""}
          </p>

          {me.isHost && !locked && candidates.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {candidates.map((player) => (
                <Button
                  key={player.id}
                  type="button"
                  size="sm"
                  variant={player.isReferee ? "default" : "outline"}
                  disabled={busy || player.isReferee}
                  onClick={() => onPick(player.id)}
                  className={cn("rounded-full px-3 text-[11px] font-bold", !player.isReferee && "border-white/10")}
                >
                  {player.isMe ? "أنا" : player.name}
                </Button>
              ))}
            </div>
          )}

          <p className="text-[10px] font-semibold text-muted-foreground">
            {locked ? "لا يمكن تغيير الحكم بعد بدء المباراة." : "اختر الحكم: أنت أو أي لاعب موجود في الغرفة."}
          </p>
        </div>
      )}
    </div>
  );
}