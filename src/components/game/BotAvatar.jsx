import { Image } from "@/components/ui/image";
import { cn } from "@/lib/utils";

export default function BotAvatar({ src, name, size = "h-8 w-8", className }) {
  return (
    <span
      className={cn(
        "grid shrink-0 place-items-center overflow-hidden rounded-xl bg-primary/10 ring-1 ring-primary/30",
        size,
        className,
      )}
    >
      {src ? (
        <Image src={src} alt={name || "منافس افتراضي"} className="h-full w-full" />
      ) : (
        <span className="text-[10px] font-black text-primary">{String(name || "؟").slice(0, 1)}</span>
      )}
    </span>
  );
}