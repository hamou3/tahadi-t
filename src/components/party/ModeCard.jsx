import { Link } from "@tanstack/react-router";
import { ArrowLeft, Users } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * بطاقة نمط لعب في صفحة ألعاب الحفلة: أيقونة متدرجة، وصف قصير،
 * وسوم سريعة، وزر يفتح صفحة تجهيز اللعبة.
 */
export default function ModeCard({ icon: Icon, title, tagline, text, tags, to, accent = "violet", disabled }) {
  const tone =
    accent === "sky"
      ? "from-sky-500/25 via-cyan-500/10 to-transparent text-sky-200"
      : accent === "amber"
        ? "from-amber-400/25 via-orange-500/10 to-transparent text-amber-200"
        : "from-violet-500/25 via-fuchsia-500/10 to-transparent text-violet-200";

  const inner = (
    <>
      <div className={cn("absolute inset-x-0 top-0 h-32 bg-gradient-to-b opacity-80", tone)} />
      <div className="relative">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-white/[0.06] ring-1 ring-white/10">
          <Icon className="h-6 w-6" />
        </span>
        <h3 className="mt-5 text-2xl font-black leading-tight">{title}</h3>
        <p className="mt-1 text-sm font-bold text-foreground/70">{tagline}</p>
        <p className="mt-3 text-[13px] leading-relaxed text-muted-foreground">{text}</p>
        <div className="mt-5 flex flex-wrap gap-1.5">
          {tags.map((tag) => (
            <span
              key={tag}
              className="flex items-center gap-1 rounded-full bg-white/[0.06] px-2.5 py-1 text-[10px] font-bold text-foreground/70"
            >
              <Users className="h-3 w-3" />
              {tag}
            </span>
          ))}
        </div>
        <span className="mt-6 inline-flex items-center gap-1.5 text-sm font-extrabold text-primary">
          ابدأ اللعب
          <ArrowLeft className="h-4 w-4" />
        </span>
      </div>
    </>
  );

  const classes = cn(
    "group relative block overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.02] p-6 transition-all",
    disabled ? "opacity-50" : "hover:-translate-y-1 hover:border-primary/40 hover:bg-white/[0.04]",
  );

  if (disabled) return <div className={classes}>{inner}</div>;

  return (
    <Link to={to} className={classes}>
      {inner}
    </Link>
  );
}