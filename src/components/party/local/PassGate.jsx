import { Hand } from "lucide-react";
import { Button } from "@/components/ui/button";

/** شاشة تمرير الموبايل: تخفي اللي جاي لحد ما صاحب الدور يمسك الجهاز. */
export default function PassGate({ name, role, hint, onReady }) {
  return (
    <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-8 text-center">
      <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-primary/15 text-primary">
        <Hand className="h-6 w-6" />
      </span>
      <p className="mt-4 text-[10px] font-extrabold tracking-widest text-muted-foreground">مرّر الموبايل لـ</p>
      <h3 className="mt-1 text-2xl font-black">{name}</h3>
      {role ? <p className="mt-1 text-sm font-extrabold text-primary">{role}</p> : null}
      {hint ? <p className="mt-2 text-[11px] leading-relaxed text-muted-foreground">{hint}</p> : null}
      <Button onClick={onReady} className="mt-6 h-12 w-full rounded-2xl text-base font-extrabold glow-primary">
        أنا {name} — ابدأ
      </Button>
    </div>
  );
}