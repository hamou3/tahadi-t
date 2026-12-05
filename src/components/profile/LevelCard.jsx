import { Sparkles } from "lucide-react";
import { Image } from "@/components/ui/image";
import { displayName } from "@/lib/user-name";

export default function LevelCard({ user, profile, progress }) {
  const name = displayName(user);
  const avatar = profile?.avatar_url || user?.avatar_url || "";
  const level = progress?.level ?? 1;
  const percent = progress?.percent ?? 0;

  return (
    <div className="surface rounded-3xl p-6">
      <div className="flex items-center gap-4">
        <span className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full bg-primary/15 text-2xl font-black text-primary ring-1 ring-white/10">
          {avatar ? (
            <Image src={avatar} alt={name} className="h-full w-full" />
          ) : (
            String(name).slice(0, 1)
          )}
        </span>

        <div className="min-w-0 flex-1">
          <p className="truncate text-lg font-black">{name}</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs font-extrabold text-primary">
            <Sparkles className="h-3.5 w-3.5" />
            المستوى {level}
          </p>
        </div>

        <div className="shrink-0 text-end">
          <p className="text-gradient text-2xl font-black">{progress?.xp ?? 0}</p>
          <p className="text-[10px] font-bold text-muted-foreground">نقطة خبرة</p>
        </div>
      </div>

      <div className="mt-5">
        <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full bg-gradient-to-l from-violet-500 to-sky-400"
            style={{ width: `${percent}%` }}
          />
        </div>
        <p className="mt-2 text-[11px] font-semibold text-muted-foreground">
          باقٍ {progress?.remaining ?? 0} نقطة للمستوى {level + 1}
        </p>
      </div>
    </div>
  );
}