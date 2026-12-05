import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Camera, CircleCheck, Loader2, Save, Trash2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { updateMyProfile } from "@/lib/profile-fns";
import { Image } from "@/components/ui/image";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/lib/AuthContext";
import { displayName } from "@/lib/user-name";

const MAX_BYTES = 4 * 1024 * 1024;

export default function ProfileForm() {
  const { user, refresh } = useAuth();
  const save = useServerFn(updateMyProfile);
  const inputRef = useRef(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setName(String(user?.display_name || user?.full_name || ""));
  }, [user?.display_name, user?.full_name]);

  useEffect(() => {
    if (!saved) return undefined;
    const id = setTimeout(() => setSaved(false), 2600);
    return () => clearTimeout(id);
  }, [saved]);

  async function persist(payload) {
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const result = await save({ data: payload });
      if (!result?.ok) {
        setError(result?.error || "تعذّر حفظ التغييرات.");
        return;
      }
      await refresh();
      setSaved(true);
    } catch {
      setError("تعذّر الاتصال بالخادم. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  function handleName(event) {
    event.preventDefault();
    if (busy) return;
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setError("الاسم يجب أن يكون حرفين على الأقل.");
      return;
    }
    if (trimmed === String(user?.display_name || "")) {
      setError("هذا هو اسمك الحالي.");
      return;
    }
    persist({ displayName: trimmed });
  }

  async function handleFile(event) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      setError("اختر صورة بصيغة PNG أو JPG.");
      return;
    }
    if (file.size > MAX_BYTES) {
      setError("حجم الصورة يجب أن يكون أقل من ٤ ميغابايت.");
      return;
    }

    setBusy(true);
    setError("");
    setSaved(false);
    let url = "";
    try {
      const uploaded = await base44.integrations.Core.UploadPublicFile({ file });
      url = uploaded.file_url;
    } catch {
      setError("تعذّر رفع الصورة. حاول مرة أخرى.");
      setBusy(false);
      return;
    }
    await persist({ avatarUrl: url });
  }

  return (
    <div className="surface space-y-6 rounded-3xl p-6">
      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <span className="grid h-24 w-24 shrink-0 place-items-center overflow-hidden rounded-full bg-primary/15 text-2xl font-black text-primary ring-1 ring-white/10">
          {user?.avatar_url ? (
            <Image src={user.avatar_url} alt={displayName(user)} className="h-full w-full" />
          ) : (
            String(displayName(user)).slice(0, 1)
          )}
        </span>

        <div className="flex-1 text-center sm:text-right">
          <p className="text-sm font-extrabold">صورتك الشخصية</p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            صورة مربعة واضحة أفضل. تظهر لزملائك بجانب اسمك داخل الغرفة.
          </p>
          <div className="mt-3 flex flex-wrap justify-center gap-2 sm:justify-start">
            <Button
              size="sm"
              className="h-10 rounded-2xl font-extrabold"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
              {user?.avatar_url ? "تغيير الصورة" : "إضافة صورة"}
            </Button>
            {user?.avatar_url && (
              <Button
                variant="ghost"
                size="sm"
                className="h-10 rounded-2xl font-bold text-rose-300"
                disabled={busy}
                onClick={() => persist({ avatarUrl: "" })}
              >
                <Trash2 className="h-4 w-4" />
                إزالة
              </Button>
            )}
          </div>
        </div>
      </div>

      <form onSubmit={handleName} className="border-t border-white/5 pt-5">
        <label htmlFor="displayName" className="text-sm font-extrabold">
          الاسم في اللعبة
        </label>
        <p className="mt-1 text-[11px] text-muted-foreground">
          من حرفين إلى ٢٠ حرفاً. يظهر في الغرف التي لم تبدأ بعد وفي المباريات القادمة.
        </p>
        <div className="mt-3 flex gap-2">
          <Input
            id="displayName"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={20}
            placeholder="اسمك"
            className="h-12 rounded-2xl border-white/10 bg-black/40 font-bold"
            autoComplete="off"
          />
          <Button type="submit" disabled={busy || !name.trim()} className="h-12 rounded-2xl px-5 font-extrabold">
            <Save className="h-4 w-4" />
            حفظ
          </Button>
        </div>
      </form>

      {error && <p className="text-[11px] font-bold text-rose-300">{error}</p>}
      {saved && !error && (
        <p className="flex items-center justify-center gap-1.5 text-[11px] font-extrabold text-emerald-300">
          <CircleCheck className="h-3.5 w-3.5" />
          تم حفظ التغييرات
        </p>
      )}

      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
    </div>
  );
}