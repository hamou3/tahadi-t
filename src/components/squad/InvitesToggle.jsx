import { Switch } from "@/components/ui/switch";

/** مفتاح استقبال دعوات اللعب: اللاعب نفسه يقفلها أو يفتحها. */
export default function InvitesToggle({ enabled, busy, onChange }) {
  return (
    <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/30 px-4 py-3">
      <div className="min-w-0">
        <p className="text-xs font-extrabold">استقبل دعوات اللعب</p>
        <p className="mt-0.5 text-[10px] font-semibold leading-relaxed text-muted-foreground">
          {enabled
            ? "زمايلك في التيم يقدروا يبعتوا لك دعوة للعب."
            : "الدعوات مقفولة، ومحدش يقدر يبعت لك دعوة."}
        </p>
      </div>
      <Switch checked={enabled} disabled={busy} onCheckedChange={onChange} />
    </div>
  );
}