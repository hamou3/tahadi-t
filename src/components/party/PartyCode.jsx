import { useState } from "react";
import { Check, Copy, Link2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** كود لعبة الحفلة مع نسخ الكود أو رابط الانضمام المباشر. */
export default function PartyCode({ code }) {
  const [copied, setCopied] = useState("");
  const digits = String(code ?? "").split("");

  async function copy(kind) {
    try {
      const value = kind === "link" ? `${window.location.origin}/party/join?code=${code}` : String(code);
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      setTimeout(() => setCopied(""), 1800);
    } catch {
      setCopied("");
    }
  }

  return (
    <div className="surface rounded-3xl p-5 text-center">
      <p className="text-[11px] font-bold text-muted-foreground">كود اللعبة</p>
      <div className="mt-3 flex justify-center gap-1.5" dir="ltr">
        {digits.map((digit, index) => (
          <span
            key={`${digit}-${index}`}
            className="grid h-12 w-9 place-items-center rounded-xl border border-white/10 bg-black/40 text-2xl font-extrabold sm:h-14 sm:w-11"
          >
            {digit}
          </span>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        <Button variant="outline" size="sm" className="rounded-full" onClick={() => copy("code")}>
          {copied === "code" ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
          {copied === "code" ? "تم النسخ" : "نسخ الكود"}
        </Button>
        <Button variant="outline" size="sm" className="rounded-full" onClick={() => copy("link")}>
          {copied === "link" ? <Check className="h-4 w-4 text-emerald-400" /> : <Link2 className="h-4 w-4" />}
          {copied === "link" ? "تم النسخ" : "نسخ الرابط"}
        </Button>
      </div>
    </div>
  );
}