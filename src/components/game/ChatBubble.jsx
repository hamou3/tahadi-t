import { Image } from "@/components/ui/image";
import { cn } from "@/lib/utils";

const timeLabel = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString("ar-EG", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Cairo",
  });
};

export default function ChatBubble({ message, isMe }) {
  return (
    <div className={cn("flex gap-2", isMe ? "flex-row-reverse" : "flex-row")}>
      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center overflow-hidden rounded-full bg-white/10 text-[10px] font-black text-foreground/70">
        {message.avatarUrl ? (
          <Image src={message.avatarUrl} alt="" className="h-full w-full" />
        ) : (
          (message.name || "لاعب").slice(0, 2)
        )}
      </span>
      <div
        className={cn(
          "max-w-[80%] rounded-2xl px-3 py-2",
          isMe ? "bg-primary/20 text-foreground" : "bg-white/[0.06] text-foreground/90",
        )}
      >
        <div className="flex items-center gap-2 text-[10px] font-bold text-muted-foreground">
          <span className="truncate">{message.name}</span>
          <span dir="ltr" className="shrink-0">
            {timeLabel(message.createdAt)}
          </span>
        </div>
        <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-relaxed">{message.text}</p>
      </div>
    </div>
  );
}