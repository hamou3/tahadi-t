import { useEffect, useState } from "react";
import { ImagePlus, Loader2, Save, Trash2 } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { CHALLENGE_OPTIONS } from "@/components/game/labels";

const EMPTY = {
  title: "",
  type: "math",
  prompt: "",
  duration_sec: 60,
  penalty_sec: 15,
  max_attempts: 2,
  answer_role: "any",
  answer_slot: 1,
  players: 3,
  answer_type: "text",
  piece_type: "text",
  reveal_seconds: 0,
  is_active: true,
  answer: "",
  pieces: ["", "", ""],
};

const fieldClass =
  "h-11 w-full rounded-xl border border-white/10 bg-black/40 px-3 text-sm font-semibold text-foreground outline-none focus:border-primary/60";
const labelClass = "mb-1.5 block text-[11px] font-bold text-muted-foreground";

export default function AdminChallengeDialog({ open, onOpenChange, challenge, solution, onSaved, onDeleted }) {
  const [form, setForm] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (!challenge) {
      setForm(EMPTY);
      return;
    }
    setForm({
      title: challenge.title || "",
      type: challenge.type || "math",
      prompt: challenge.prompt || "",
      duration_sec: Number(challenge.duration_sec || 60),
      penalty_sec: Number(challenge.penalty_sec ?? 15),
      max_attempts: Number(challenge.max_attempts || 2),
      answer_role: challenge.answer_role || "any",
      answer_slot: Number(challenge.answer_slot || 1),
      players: Number(challenge.players_max || 3),
      answer_type: challenge.answer_type || "text",
      piece_type: challenge.piece_type || "text",
      reveal_seconds: Number(challenge.reveal_seconds || 0),
      is_active: challenge.is_active !== false,
      answer: solution?.answer || "",
      pieces: [0, 1, 2].map((index) => solution?.pieces?.[index] || ""),
    });
  }, [open, challenge, solution]);

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  async function uploadImage(index, file) {
    if (!file) return;
    setBusy(true);
    try {
      const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
      setForm((prev) => {
        const pieces = [...prev.pieces];
        pieces[index] = file_url;
        return { ...prev, pieces };
      });
    } catch {
      setError("تعذّر رفع الصورة. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  async function handleSave() {
    if (!form.title.trim() || !form.prompt.trim() || !form.answer.trim()) {
      setError("العنوان والتعليمات والإجابة الصحيحة مطلوبة.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const payload = {
        title: form.title.trim(),
        type: form.type,
        prompt: form.prompt.trim(),
        duration_sec: Number(form.duration_sec) || 60,
        penalty_sec: Number(form.penalty_sec) || 0,
        max_attempts: Math.max(1, Number(form.max_attempts) || 1),
        answer_role: form.answer_role,
        answer_slot: Number(form.answer_slot) || 1,
        players_min: Number(form.players),
        players_max: Number(form.players),
        answer_type: form.answer_type,
        piece_type: form.piece_type,
        reveal_seconds: Number(form.reveal_seconds) || 0,
        is_active: !!form.is_active,
      };
      const pieces = form.pieces.slice(0, Number(form.players)).map((piece) => piece.trim());

      let challengeId = challenge?.id;
      if (challengeId) {
        await base44.entities.Challenge.update(challengeId, payload);
      } else {
        const created = await base44.entities.Challenge.create(payload);
        challengeId = created.id;
      }

      if (solution?.id) {
        await base44.entities.ChallengeSolution.update(solution.id, { answer: form.answer.trim(), pieces });
      } else {
        await base44.entities.ChallengeSolution.create({ challenge_id: challengeId, answer: form.answer.trim(), pieces });
      }

      onSaved?.();
      onOpenChange(false);
    } catch {
      setError("تعذّر حفظ التحدي. تحقق من اتصالك وحاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!challenge?.id) return;
    setBusy(true);
    try {
      if (solution?.id) await base44.entities.ChallengeSolution.delete(solution.id);
      await base44.entities.Challenge.delete(challenge.id);
      onDeleted?.();
      onOpenChange(false);
    } catch {
      setError("تعذّر حذف التحدي.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto border-white/10 bg-[hsl(258_40%_8%)] sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-start">{challenge ? "تعديل التحدي" : "تحدي جديد"}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>عنوان التحدي</label>
              <Input value={form.title} onChange={(e) => set("title", e.target.value)} className="rounded-xl" placeholder="مثال: أعمدة المكعبات" />
            </div>
            <div>
              <label className={labelClass}>نوع التحدي</label>
              <select className={fieldClass} value={form.type} onChange={(e) => set("type", e.target.value)}>
                {CHALLENGE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className={labelClass}>التعليمات التي تظهر لكل اللاعبين</label>
            <textarea
              value={form.prompt}
              onChange={(e) => set("prompt", e.target.value)}
              rows={3}
              className="w-full rounded-xl border border-white/10 bg-black/40 p-3 text-sm font-semibold outline-none focus:border-primary/60"
              placeholder="مثال: اجمعوا أجزاء المعادلة واحسبوا الناتج النهائي."
            />
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div>
              <label className={labelClass}>مدة الجولة (ثانية)</label>
              <Input type="number" value={form.duration_sec} onChange={(e) => set("duration_sec", e.target.value)} className="rounded-xl" />
            </div>
            <div>
              <label className={labelClass}>جزاء الخطأ (ثانية)</label>
              <Input type="number" value={form.penalty_sec} onChange={(e) => set("penalty_sec", e.target.value)} className="rounded-xl" />
            </div>
            <div>
              <label className={labelClass}>عدد اللاعبين</label>
              <select className={fieldClass} value={form.players} onChange={(e) => set("players", Number(e.target.value))}>
                <option value={2}>٢ لاعبين</option>
                <option value={3}>٣ لاعبين</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>وقت ظهور المعلومة</label>
              <Input type="number" value={form.reveal_seconds} onChange={(e) => set("reveal_seconds", e.target.value)} className="rounded-xl" />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label className={labelClass}>محاولات كل فريق</label>
              <Input
                type="number"
                min="1"
                max="5"
                value={form.max_attempts}
                onChange={(e) => set("max_attempts", e.target.value)}
                className="rounded-xl"
              />
            </div>
            <div>
              <label className={labelClass}>من يرسل الإجابة</label>
              <select className={fieldClass} value={form.answer_role} onChange={(e) => set("answer_role", e.target.value)}>
                <option value="any">أي لاعب في الفريق</option>
                <option value="captain">قائد الفريق</option>
                <option value="slot">لاعب برقم محدد</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>رقم اللاعب المسؤول</label>
              <select
                className={fieldClass}
                value={form.answer_slot}
                disabled={form.answer_role !== "slot"}
                onChange={(e) => set("answer_slot", Number(e.target.value))}
              >
                <option value={1}>اللاعب ١</option>
                <option value={2}>اللاعب ٢</option>
                <option value={3}>اللاعب ٣</option>
              </select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className={labelClass}>نوع الإجابة</label>
              <select className={fieldClass} value={form.answer_type} onChange={(e) => set("answer_type", e.target.value)}>
                <option value="text">نص</option>
                <option value="number">رقم</option>
                <option value="player">رقم لاعب</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>نوع معلومات اللاعبين</label>
              <select className={fieldClass} value={form.piece_type} onChange={(e) => set("piece_type", e.target.value)}>
                <option value="text">نص</option>
                <option value="image">صور</option>
              </select>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-3">
            <p className={labelClass}>معلومة كل لاعب (تظهر له وحده)</p>
            <div className="space-y-2">
              {Array.from({ length: Number(form.players) }).map((_, index) => (
                <div key={index} className="flex items-center gap-2">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/5 text-xs font-bold">
                    {index + 1}
                  </span>
                  <Input
                    value={form.pieces[index] || ""}
                    onChange={(e) => {
                      const pieces = [...form.pieces];
                      pieces[index] = e.target.value;
                      set("pieces", pieces);
                    }}
                    className="rounded-xl"
                    placeholder={form.piece_type === "image" ? "رابط الصورة" : "نص المعلومة"}
                  />
                  {form.piece_type === "image" && (
                    <label className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-lg bg-primary/15 text-primary">
                      <ImagePlus className="h-4 w-4" />
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => uploadImage(index, e.target.files?.[0])}
                      />
                    </label>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className={labelClass}>الإجابة الصحيحة (مخفية عن اللاعبين)</label>
            <Input value={form.answer} onChange={(e) => set("answer", e.target.value)} className="rounded-xl" placeholder="الإجابة التي تُقارن بها إجابات الفرق" />
          </div>

          <label className="flex items-center gap-2 text-xs font-bold text-foreground/80">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => set("is_active", e.target.checked)}
              className="h-4 w-4 accent-violet-500"
            />
            متاح للاختيار داخل المباريات
          </label>

          {error && <p className="rounded-xl bg-destructive/15 px-3 py-2 text-xs font-bold text-rose-300">{error}</p>}

          <div className="flex items-center justify-between gap-2 pt-1">
            {challenge ? (
              <Button variant="ghost" size="sm" onClick={handleDelete} disabled={busy} className="text-rose-300">
                <Trash2 className="h-4 w-4" />
                حذف
              </Button>
            ) : (
              <span />
            )}
            <Button onClick={handleSave} disabled={busy} className="rounded-xl px-6 font-extrabold">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              حفظ التحدي
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}