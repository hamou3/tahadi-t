import { useCallback, useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, PenSquare, Send, Sparkles } from "lucide-react";
import { listMyChallenges, submitChallenge } from "@/lib/studio-fns";
import { CHALLENGE_OPTIONS } from "@/components/game/labels";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authed/studio")({
  head: () => ({ meta: [{ title: "صانع التحديات | تحدي التفاهم" }] }),
  component: StudioPage,
});

const DIFFICULTIES = [
  { value: "easy", label: "سهل" },
  { value: "medium", label: "متوسط" },
  { value: "hard", label: "صعب" },
  { value: "expert", label: "خبير" },
];

const STATUS = {
  pending: { label: "قيد المراجعة", className: "border-amber-400/30 text-amber-300" },
  approved: { label: "معتمد", className: "border-emerald-400/30 text-emerald-300" },
  rejected: { label: "مرفوض", className: "border-rose-400/30 text-rose-300" },
};

const fieldClass =
  "h-11 w-full rounded-xl border border-white/10 bg-black/40 px-3 text-sm font-semibold text-foreground outline-none focus:border-primary/60";
const labelClass = "mb-1.5 block text-[11px] font-bold text-muted-foreground";

const EMPTY = { title: "", type: "math", difficulty: "medium", prompt: "", answer: "", pieces: ["", "", ""] };

function StudioPage() {
  const send = useServerFn(submitChallenge);
  const list = useServerFn(listMyChallenges);
  const [form, setForm] = useState(EMPTY);
  const [mine, setMine] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const reload = useCallback(async () => {
    const rows = await list().catch(() => []);
    setMine(Array.isArray(rows) ? rows : []);
  }, [list]);

  useEffect(() => {
    reload();
  }, [reload]);

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setDone("");
    setBusy(true);
    try {
      const result = await send({ data: form });
      if (!result?.ok) {
        setError(result?.error || "تعذّر إرسال التحدي.");
        return;
      }
      setForm(EMPTY);
      setDone("أُرسل تحديك للمراجعة. سيظهر في المباريات بعد اعتماد المالك.");
      await reload();
    } catch {
      setError("تعذّر الاتصال بالخادم. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl space-y-5 px-5 pb-24 pt-8">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-black sm:text-3xl">
          <PenSquare className="h-6 w-6 text-primary" />
          صانع التحديات
        </h1>
        <p className="mt-1 text-xs font-semibold leading-relaxed text-muted-foreground">
          اكتب لغزك بنفسك: تعليمات واضحة، ثلاث معلومات مختلفة يتقاسمها الفريق، وإجابة واحدة صحيحة. يمر التحدي على مراجعة
          المالك قبل أن يدخل المباريات.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="surface space-y-4 rounded-3xl p-5">
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className={labelClass}>عنوان التحدي</label>
            <Input
              value={form.title}
              onChange={(event) => set("title", event.target.value)}
              maxLength={60}
              className="rounded-xl"
              placeholder="مثال: أرقام الحافلة"
            />
          </div>
          <div>
            <label className={labelClass}>نوع التحدي</label>
            <select className={fieldClass} value={form.type} onChange={(event) => set("type", event.target.value)}>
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
            onChange={(event) => set("prompt", event.target.value)}
            rows={3}
            maxLength={300}
            className="w-full rounded-xl border border-white/10 bg-black/40 p-3 text-sm font-semibold outline-none focus:border-primary/60"
            placeholder="مثال: كل لاعب يرى رقماً واحداً، اجمعوا الأرقام واحسبوا الناتج."
          />
        </div>

        <div>
          <label className={labelClass}>مستوى الصعوبة</label>
          <select className={fieldClass} value={form.difficulty} onChange={(event) => set("difficulty", event.target.value)}>
            {DIFFICULTIES.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-3">
          <p className={labelClass}>معلومة كل لاعب (تظهر له وحده)</p>
          <div className="space-y-2">
            {form.pieces.map((piece, index) => (
              <div key={index} className="flex items-center gap-2">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-white/5 text-xs font-bold">
                  {index + 1}
                </span>
                <Input
                  value={piece}
                  onChange={(event) => {
                    const pieces = [...form.pieces];
                    pieces[index] = event.target.value;
                    set("pieces", pieces);
                  }}
                  maxLength={120}
                  className="rounded-xl"
                  placeholder="نص المعلومة"
                />
              </div>
            ))}
          </div>
        </div>

        <div>
          <label className={labelClass}>الإجابة الصحيحة (مخفية عن اللاعبين)</label>
          <Input
            value={form.answer}
            onChange={(event) => set("answer", event.target.value)}
            maxLength={40}
            className="rounded-xl"
            placeholder="إجابة واحدة فقط"
          />
        </div>

        {error && <p className="rounded-xl bg-destructive/15 px-3 py-2 text-xs font-bold text-rose-300">{error}</p>}
        {done && <p className="rounded-xl bg-emerald-500/15 px-3 py-2 text-xs font-bold text-emerald-300">{done}</p>}

        <Button type="submit" disabled={busy} className="h-12 w-full rounded-2xl font-extrabold">
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          إرسال التحدي للمراجعة
        </Button>
      </form>

      <div className="surface overflow-hidden rounded-3xl">
        <div className="border-b border-white/5 px-5 py-4">
          <h2 className="flex items-center gap-2 text-sm font-extrabold">
            <Sparkles className="h-4 w-4 text-primary" />
            تحدياتي
          </h2>
          <p className="mt-0.5 text-[11px] text-muted-foreground">آخر ٢٠ تحدياً أرسلتها وحالة كل واحد منها</p>
        </div>
        {mine.length === 0 ? (
          <p className="px-5 py-8 text-center text-xs text-muted-foreground">لم ترسل أي تحدٍ بعد.</p>
        ) : (
          <ul className="divide-y divide-white/5">
            {mine.map((row) => {
              const status = STATUS[row.status] || STATUS.pending;
              return (
                <li key={row.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{row.title}</p>
                    <p className="text-[10px] text-muted-foreground">{CHALLENGE_OPTIONS.find((o) => o.value === row.type)?.label || row.type}</p>
                  </div>
                  <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[10px] font-bold ${status.className}`}>
                    {status.label}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </main>
  );
}