import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Lock, MessageSquare, Send, Users, X } from "lucide-react";
import { listMessages, sendMessage } from "@/lib/chat-fns";
import ChatBubble from "@/components/game/ChatBubble";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export default function RoomChat({ roomId, me, status }) {
  const fetchMessages = useServerFn(listMessages);
  const send = useServerFn(sendMessage);
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("room");
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [canSend, setCanSend] = useState(true);
  const bottomRef = useRef(null);
  const inTeam = me?.team === "A" || me?.team === "B";
  const closed = status === "finished";

  const load = useCallback(async () => {
    if (tab === "team" && !inTeam) {
      setMessages([]);
      return;
    }
    try {
      const result = await fetchMessages({ data: { roomId, scope: tab === "team" ? "team" : "room" } });
      if (!result?.ok) {
        setError(result?.error || "تعذّر تحميل المحادثة.");
        return;
      }
      setMessages(result.messages || []);
      setCanSend(!!result.canSend);
      setError(result.error || "");
    } catch {
      setError("تعذّر الاتصال بالخادم.");
    }
  }, [fetchMessages, inTeam, roomId, tab]);

  useEffect(() => {
    if (!open) return undefined;
    load();
    const id = setInterval(load, 2500);
    return () => clearInterval(id);
  }, [load, open]);

  useEffect(() => {
    if (!open) return;
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages, open]);

  async function handleSend(event) {
    event.preventDefault();
    const value = text.trim();
    if (!value || busy || closed) return;
    setBusy(true);
    setError("");
    try {
      const result = await send({ data: { roomId, scope: tab === "team" ? "team" : "room", text: value } });
      if (!result?.ok) {
        setError(result?.error || "تعذّر إرسال الرسالة.");
      } else {
        setText("");
        await load();
      }
    } catch {
      setError("تعذّر الاتصال بالخادم.");
    } finally {
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <Button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 left-4 z-40 h-12 gap-2 rounded-full px-4 text-sm font-extrabold shadow-lg glow-primary"
      >
        <MessageSquare className="h-4 w-4" />
        المحادثة
      </Button>
    );
  }

  return (
    <div className="surface fixed bottom-3 left-3 right-3 z-50 flex h-[26rem] max-h-[75vh] flex-col overflow-hidden rounded-3xl sm:right-auto sm:w-[22rem]">
      <div className="flex items-center justify-between gap-2 border-b border-white/5 px-4 py-3">
        <p className="flex items-center gap-2 text-sm font-extrabold">
          <MessageSquare className="h-4 w-4 text-primary" />
          المحادثة
        </p>
        <Button type="button" variant="ghost" size="icon" onClick={() => setOpen(false)} aria-label="إغلاق المحادثة">
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-1 p-2">
        <button
          type="button"
          onClick={() => setTab("room")}
          className={cn(
            "flex h-9 items-center justify-center gap-1.5 rounded-2xl text-[11px] font-extrabold transition-colors",
            tab === "room" ? "bg-primary/20 text-primary" : "bg-white/[0.03] text-muted-foreground",
          )}
        >
          <Users className="h-3.5 w-3.5" />
          شات الغرفة
        </button>
        <button
          type="button"
          onClick={() => setTab("team")}
          disabled={!inTeam}
          className={cn(
            "flex h-9 items-center justify-center gap-1.5 rounded-2xl text-[11px] font-extrabold transition-colors disabled:opacity-40",
            tab === "team" ? "bg-secondary/20 text-secondary" : "bg-white/[0.03] text-muted-foreground",
          )}
        >
          <Lock className="h-3.5 w-3.5" />
          شات فريقي
        </button>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto px-3 pb-2">
        {tab === "team" && !inTeam ? (
          <p className="mt-6 rounded-2xl bg-white/[0.04] px-3 py-4 text-center text-[11px] font-bold leading-relaxed text-muted-foreground">
            شات الفريق يظهر بعد توزيعك على فريق. رسائله لا يراها إلا أعضاء فريقك.
          </p>
        ) : messages.length === 0 ? (
          <p className="mt-6 text-center text-[11px] font-bold text-muted-foreground">
            لا توجد رسائل بعد. ابدأ الحديث مع رفاقك.
          </p>
        ) : (
          messages.map((message) => (
            <ChatBubble key={message.id} message={message} isMe={message.playerId === me?.playerId} />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {error ? <p className="px-3 pb-1 text-[10px] font-bold text-rose-300">{error}</p> : null}

      {closed ? (
        <p className="border-t border-white/5 px-4 py-3 text-center text-[11px] font-bold text-muted-foreground">
          انتهت المباراة، والمحادثة متاحة للقراءة فقط.
        </p>
      ) : (
        <form onSubmit={handleSend} className="flex items-center gap-2 border-t border-white/5 p-2">
          <Input
            value={text}
            onChange={(event) => setText(event.target.value.slice(0, 300))}
            placeholder={tab === "team" ? "رسالة لفريقك فقط…" : "رسالة لكل اللاعبين…"}
            maxLength={300}
            disabled={tab === "team" && !inTeam}
            className="h-10 rounded-2xl border-white/10 bg-black/30 text-xs font-semibold"
          />
          <Button
            type="submit"
            size="icon"
            disabled={busy || !canSend || !text.trim() || (tab === "team" && !inTeam)}
            className="h-10 w-10 shrink-0 rounded-2xl"
            aria-label="إرسال"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          </Button>
        </form>
      )}
    </div>
  );
}