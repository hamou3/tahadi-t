import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";

/** دعوات اللعب الواردة لي من زملاء التيم. */
export default function InviteInbox({ invites, busy, onRespond }) {
  if (!invites?.length) return null;

  return (
    <div className="surface rounded-3xl border-primary/30 p-5">
      <p className="flex items-center gap-2 text-sm font-extrabold">
        <Bell className="h-4 w-4 text-primary" />
        دعوات للعب
      </p>
      <ul className="mt-3 space-y-2">
        {invites.map((invite) => (
          <li
            key={invite.id}
            className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/30 px-3 py-2.5"
          >
            <p className="text-xs font-bold">
              <span className="text-primary">{invite.fromName}</span> بيدعوك للعب الآن
            </p>
            <span className="flex shrink-0 items-center gap-1.5">
              <Button
                size="sm"
                className="h-8 rounded-lg px-3 text-[10px] font-extrabold"
                disabled={busy}
                onClick={() => onRespond(invite, true)}
              >
                أنا جاهز
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 rounded-lg px-3 text-[10px] font-extrabold text-muted-foreground"
                disabled={busy}
                onClick={() => onRespond(invite, false)}
              >
                مش دلوقتي
              </Button>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}