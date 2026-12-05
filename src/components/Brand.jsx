import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

export default function Brand({ className, compact = false }) {
  return (
    <Link to="/" className={cn("group flex items-center gap-3", className)}>
      <img
        src="https://media.base44.com/images/public/6b0b5d3f8e121d8296d929d7/a6a1e9ee8782123c321ad47110c214cd_generated_image.png"
        alt="تحدي التفاهم"
        className="h-11 w-11 rounded-2xl shadow-[0_10px_30px_-12px_hsl(265_90%_60%)]"
      />
      {!compact && (
        <span className="flex flex-col leading-none">
          <span className="text-lg font-extrabold tracking-tight text-foreground">تحدي التفاهم</span>
          <span className="mt-1 text-[11px] font-medium text-muted-foreground">لعبة الفريقين السريعة</span>
        </span>
      )}
    </Link>
  );
}