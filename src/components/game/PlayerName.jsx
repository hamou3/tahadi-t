import { Crown, Cpu, Gavel, ShieldCheck } from "lucide-react";
import BotAvatar from "@/components/game/BotAvatar";
import { levelLabel } from "@/lib/bot-personas";

export default function PlayerName({ player }) {
  if (player.isBot) {
    return (
      <span className="flex min-w-0 items-center gap-1.5">
        <BotAvatar src={player.botAvatar} name={player.name} size="h-6 w-6" />
        <span className="truncate text-sm font-bold text-foreground/90">{player.name}</span>
        <span className="shrink-0 rounded-full bg-primary/15 px-1.5 py-0.5 text-[9px] font-bold text-primary">
          {levelLabel(player.botLevel)}
        </span>
        <Cpu className="h-3 w-3 shrink-0 text-primary/60" title="منافس افتراضي" />
        {player.isCaptain && <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" />}
      </span>
    );
  }

  return (
    <span className="flex min-w-0 items-center gap-1.5">
      {player.avatarUrl && (
        <BotAvatar src={player.avatarUrl} name={player.name} size="h-6 w-6" className="bg-white/10 ring-white/15" />
      )}
      {player.online ? (
        <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" title="متصل الآن" />
      ) : (
        <span
          className="shrink-0 rounded-full bg-white/10 px-1.5 py-0.5 text-[9px] font-bold text-muted-foreground"
          title="انقطع اتصاله"
        >
          غير متصل
        </span>
      )}
      <span className="truncate text-sm font-bold text-foreground/90">{player.name}</span>
      {player.isMe && <span className="shrink-0 text-[10px] font-bold text-primary">(أنت)</span>}
      {player.isCaptain && <Crown className="h-3.5 w-3.5 shrink-0 text-amber-300" />}
      {player.isReferee && <Gavel className="h-3.5 w-3.5 shrink-0 text-amber-300" title="الحكم" />}
      {player.isHost && <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-amber-300/60" />}
    </span>
  );
}