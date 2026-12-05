import { useState } from "react";
import { Check, Copy, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function RoomCode({ code, hint = "شارك هذا الكود مع أصدقائك للانضمام" }) {
  const [copied, setCopied] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(String(code));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/join?code=${code}`);
      setLinkCopied(true);
      setTimeout(() => setLinkCopied(false), 1800);
    } catch {
      setLinkCopied(false);
    }
  }

  return (
    <div className="surface rounded-3xl p-6 text-center">
      <p className="text-xs font-bold text-muted-foreground">كود الغرفة</p>
      <div className="mt-3 flex justify-center gap-1.5" dir="ltr">
        {String(code ?? "")
          .split("")
          .map((digit, index) => (
            <span
              key={`${digit}-${index}`}
              className="grid h-12 w-9 place-items-center rounded-xl border border-white/10 bg-black/40 text-2xl font-extrabold text-foreground sm:h-14 sm:w-11"
            >
              {digit}
            </span>
          ))}
      </div>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Button variant="outline" size="sm" onClick={copy} className="rounded-full">
          {copied ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
          {copied ? "تم النسخ" : "نسخ الكود"}
        </Button>
        <Button variant="outline" size="sm" onClick={copyLink} className="rounded-full">
          {linkCopied ? <Check className="h-4 w-4 text-emerald-400" /> : <Link2 className="h-4 w-4" />}
          {linkCopied ? "تم نسخ الرابط" : "نسخ رابط الغرفة"}
        </Button>
      </div>
      <p className="mt-3 text-[11px] text-muted-foreground">{hint}</p>
    </div>
  );
}