import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { MessageCircle, Send, X } from "lucide-react";
import { listPartyMessages, sendPartyMessage } from "@/lib/party-chat-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const POLL_MS = 5000;

/** شات الغرفة داخل ألعاب الحفلة: تبويب عام لكل اللاعبين وتبويب للفريق يرد فيه المنافس الافتراضي. */
export default function PartyChat({ partyId, allowTeam = true }) {
  const load = useServerFn(listPartyMessages);
  const send = useServerFn(sendPartyMessage);
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState("room");
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const bottom = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    let alive = true;
    const pull = async () => {
      try {
        const result = await load({ data: { partyId, scope } });
        if (alive && result?.ok) setMessages(result.messages || []);
      } catch {
        /* نتجاهل انقطاع مؤقت ونجرب في الدورة الجاية */
      }
    };
    pull();
    const timer = setInterval(pull, POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [open, scope, partyId]);

  useEffect(() => {
    if (open && bottom.current) bottom.current.scrollIntoView({ block: "end" });
  }, [messages, open]);

  async function submit(event) {
    event.preventDefault();
    const value = text.trim();
    if (!value || busy) return;
    setText("");
    setBusy(true);
    try {
      await send({ data: { partyId, text: value, scope } });
      const result = await load({ data: { partyId, scope } });
      if (result?.ok) setMessages(result.messages || []);
    } catch {
      /* الرسالة هتتبعت تاني لو الاتصال رجع */
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-5 left-5 z-40 flex h-12 items-center gap-2 rounded-full bg-primary px-4 text-xs font-extrabold text-primary-foreground shadow-lg glow-primary"
        aria-label="افتح الشات"
      >
        <MessageCircle className="h-4 w-4" />
        الشات
      </button>
    );
  }

  return (
    <div className="fixed bottom-4 left-4 z-40 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-3xl border border-white/10 bg-[hsl(258_34%_9%)] shadow-2xl">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
        <div className="flex items-center gap-1.5">
          {allowTeam ? (
            <>
              <button
                type="button"
                onClick={() => setScope("room")}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[10px] font-extrabold",
                  scope === "room" ? "bg-primary/20 text-primary" : "text-muted-foreground",
                )}
              >
                الغرفة
              </button>
              <button
                type="button"
                onClick={() => setScope("team")}
                className={cn(
                  "rounded-full px-2.5 py-1 text-[10px] font-extrabold",
                  scope === "team" ? "bg-primary/20 text-primary" : "text-muted-foreground",
                )}
              >
                فريقي
              </button>
            </>
          ) : (
            <span className="px-1 text-[11px] font-extrabold">شات الغرفة</span>
          )}
        </div>
        <button type="button" onClick={() => setOpen(false)} aria-label="اقفل الشات">
          <X className="h-4 w-4 text-muted-foreground" />
        </button>
      </div>

      <div className="h-56 space-y-1.5 overflow-y-auto px-3 py-2">
        {messages.length ? (
          messages.map((message) => (
            <div
              key={message.id}
              className={cn(
                "max-w-[85%] rounded-2xl px-2.5 py-1.5 text-[11px] leading-relaxed",
                message.mine ? "ms-auto bg-primary/25 text-foreground" : "bg-white/[0.06] text-foreground/90",
              )}
            >
              {!message.mine ? (
                <span className="block text-[9px] font-extrabold text-primary">
                  {message.name}
                  {message.isBot ? " · منافس" : ""}
                </span>
              ) : null}
              {message.text}
            </div>
          ))
        ) : (
          <p className="pt-8 text-center text-[11px] text-muted-foreground">لسه مفيش كلام… ابدأ انت.</p>
        )}
        <div ref={bottom} />
      </div>

      <form onSubmit={submit} className="flex items-center gap-1.5 border-t border-white/10 p-2">
        <Input
          value={text}
          onChange={(event) => setText(event.target.value.slice(0, 140))}
          placeholder="اكتب رسالة…"
          className="h-9 rounded-xl border-white/10 bg-black/30 text-[11px] font-bold"
        />
        <Button
          type="submit"
          size="icon"
          className="h-9 w-9 shrink-0 rounded-xl"
          disabled={busy || !text.trim()}
          aria-label="إرسال الرسالة"
        >
          <Send className="h-3.5 w-3.5" />
        </Button>
      </form>
    </div>
  );
}