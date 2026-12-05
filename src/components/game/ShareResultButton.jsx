import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/** يشارك رابط بطاقة نتيجة المباراة، وينسخه إن لم يدعم المتصفح المشاركة الأصلية. */
export default function ShareResultButton({ code, className }) {
  const [copied, setCopied] = useState(false);

  async function share() {
    const url = `${window.location.origin}/share/${code}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: "نتيجة مباراة تحدي التفاهم", url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // أغلق المستخدم نافذة المشاركة، أو رفض المتصفح الوصول إلى الحافظة.
    }
  }

  return (
    <Button
      type="button"
      size="lg"
      variant="secondary"
      onClick={share}
      className={className || "h-12 flex-1 rounded-2xl font-extrabold"}
    >
      {copied ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
      {copied ? "تم نسخ الرابط" : "مشاركة النتيجة"}
    </Button>
  );
}