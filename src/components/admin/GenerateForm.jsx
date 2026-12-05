import { Loader2, Sparkles } from "lucide-react";
import { useState } from "react";
import { CHALLENGE_OPTIONS, DIFFICULTY_OPTIONS } from "@/components/game/labels";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function GenerateForm({ busy, onGenerate }) {
  const [type, setType] = useState("mix");
  const [difficulty, setDifficulty] = useState("medium");
  const [count, setCount] = useState("1");

  return (
    <div className="surface rounded-3xl p-5">
      <div className="flex items-center gap-2">
        <Sparkles className="h-4 w-4 text-primary" />
        <p className="text-sm font-extrabold">توليد لغز جديد</p>
      </div>
      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
        يكتب المحرك لغزاً كاملاً بتوزيع معلومات على ثلاثة لاعبين، ويتحقق من وحدانية الإجابة وكفاية القطع قبل حفظه
        للمراجعة.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <div className="space-y-1.5">
          <Label className="text-[11px] font-bold text-muted-foreground">نوع التحدي</Label>
          <Select value={type} onValueChange={setType}>
            <SelectTrigger className="h-10 rounded-xl border-white/10 bg-black/30 text-xs font-bold">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="mix">متنوّع</SelectItem>
              {CHALLENGE_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-[11px] font-bold text-muted-foreground">الصعوبة</Label>
          <Select value={difficulty} onValueChange={setDifficulty}>
            <SelectTrigger className="h-10 rounded-xl border-white/10 bg-black/30 text-xs font-bold">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {DIFFICULTY_OPTIONS.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label className="text-[11px] font-bold text-muted-foreground">عدد الألغاز</Label>
          <Select value={count} onValueChange={setCount}>
            <SelectTrigger className="h-10 rounded-xl border-white/10 bg-black/30 text-xs font-bold">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1">لغز واحد</SelectItem>
              <SelectItem value="2">لغزان</SelectItem>
              <SelectItem value="3">ثلاثة ألغاز</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <Button
        className="mt-4 h-11 w-full rounded-xl font-extrabold glow-primary"
        disabled={busy}
        onClick={() => onGenerate({ type, difficulty, count: Number(count) })}
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
        {busy ? "جارٍ التوليد والتحقق..." : "توليد"}
      </Button>
    </div>
  );
}