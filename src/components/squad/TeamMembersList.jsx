import { Loader2, Send } from "lucide-react";
import { Button } from "@/components/ui/button";

const INVITE_STATUS = {
  accepted: { label: "قبل الدعوة", tone: "text-emerald-300" },
  declined: { label: "رفض الدعوة", tone: "text-rose-300" },
  seen: { label: "دخل الموقع", tone: "text-sky-300" },
  pending: { label: "لم يدخل بعد", tone: "text-muted-foreground" },
};

/** أعضاء التيم: من متصل الآن، وحالة آخر دعوة أرسلتها لكل زميل. */
export default function TeamMembersList({ squad, meUserId, status, inviting, onInvite }) {
  const presence = new Map((status?.members ?? []).map((member) => [member.userId, member]));
  const outgoing = status?.outgoing ?? {};
  const freeSeats = Math.max(0, squad.max - squad.members.length);

  return (
    <ul className="mt-4 space-y-2">
      {squad.members.map((member) => {
        const live = presence.get(member.userId);
        const sent = outgoing[member.userId];
        const invite = sent ? INVITE_STATUS[sent.status] ?? INVITE_STATUS.pending : null;
        const blocked = live?.invitesEnabled === false;
        const isMe = member.userId === meUserId;

        return (
          <li key={member.userId} className="rounded-xl bg-black/30 px-3 py-2.5">
            <div className="flex items-center justify-between gap-2 text-xs font-bold">
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className={
                    live?.online
                      ? "h-2 w-2 shrink-0 rounded-full bg-emerald-400 shadow-[0_0_8px] shadow-emerald-400/70"
                      : "h-2 w-2 shrink-0 rounded-full bg-white/25"
                  }
                />
                <span className="truncate">{member.name}</span>
                {member.isOwner ? <span className="text-[10px] text-amber-300">القائد</span> : null}
                {isMe ? <span className="text-[10px] text-muted-foreground">أنت</span> : null}
              </span>

              <span className="flex shrink-0 items-center gap-1.5">
                {live?.online ? (
                  <span className="text-[10px] font-bold text-emerald-300">متصل الآن</span>
                ) : null}
                {!isMe ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 gap-1 rounded-lg px-2 text-[10px] font-extrabold"
                    disabled={!!inviting || blocked}
                    onClick={() => onInvite(member)}
                  >
                    {inviting === member.userId ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    ادعُه للعب
                  </Button>
                ) : null}
              </span>
            </div>

            {!isMe && (blocked || invite) ? (
              <p
                className={`mt-1 ps-4 text-[10px] font-bold ${
                  blocked ? "text-muted-foreground" : invite.tone
                }`}
              >
                {blocked ? "قافل استقبال الدعوات" : invite.label}
              </p>
            ) : null}
          </li>
        );
      })}

      {Array.from({ length: freeSeats }).map((_, index) => (
        <li
          key={`free-${index}`}
          className="rounded-xl border border-dashed border-white/10 px-3 py-2.5 text-center text-[11px] text-muted-foreground"
        >
          مقعد فارغ — شارك الكود
        </li>
      ))}
    </ul>
  );
}