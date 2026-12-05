import { useEffect, useState } from "react";
import { useNavigate, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Clock, Gavel, Ghost, Infinity as InfinityIcon, ListOrdered, Sparkles, UserRound, Users } from "lucide-react";
import { createRoom } from "@/lib/game-fns";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { POWER_META } from "@/lib/powers";
import { cn } from "@/lib/utils";
import { displayName } from "@/lib/user-name";

export const Route = createFileRoute("/_authed/create")({
  head: () => ({ meta: [{ title: "إنشاء غرفة | تحدي التفاهم" }] }),
  component: CreateRoomPage,
});

const options = [
  { size: 2, title: "فريقان · ٢ لكل فريق", desc: "٤ لاعبين في المجموع. مباراة سريعة ومباشرة.", badge: "٤ لاعبين" },
  { size: 3, title: "فريقان · ٣ لكل فريق", desc: "٦ لاعبين في المجموع. تحديات أغنى وتوزيع أدوار أوسع.", badge: "٦ لاعبين" },
];

function CreateRoomPage() {
  const create = useServerFn(createRoom);
  const navigate = useNavigate();
  const { user } = useAuth();
  const [teamSize, setTeamSize] = useState(2);
  const [rounds, setRounds] = useState(5);
  const [powersEnabled, setPowersEnabled] = useState(false);
  const [allowedPowers, setAllowedPowers] = useState(POWER_META.map((item) => item.key));
  const [saboteurEnabled, setSaboteurEnabled] = useState(false);
  const [refereeEnabled, setRefereeEnabled] = useState(false);
  const [timerMode, setTimerMode] = useState("timed");
  const [nickname, setNickname] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setNickname((current) => current || displayName(user, ""));
  }, [user]);

  async function handleCreate() {
    if (powersEnabled && !allowedPowers.length) {
      setError("اختر قدرة واحدة على الأقل، أو أوقف القدرات الخاصة.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const result = await create({
        data: {
          teamSize,
          rounds,
          nickname,
          powersEnabled,
          allowedPowers: powersEnabled ? allowedPowers : [],
          saboteurEnabled,
          timerMode,
          refereeEnabled,
        },
      });
      if (!result?.ok) {
        setError(result?.error || "تعذّر إنشاء الغرفة. حاول مرة أخرى.");
        return;
      }
      navigate({ to: "/room/$roomId", params: { roomId: result.roomId } });
    } catch {
      setError("تعذّر إنشاء الغرفة. تحقق من اتصالك بالإنترنت.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-5 pb-20 pt-10">
      <h1 className="text-3xl font-black sm:text-4xl">إنشاء غرفة جديدة</h1>
      <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
        اختر اسمك المستعار وعدد اللاعبين في كل فريق، ثم شارك كود الغرفة مع أصدقائك. أنت من يوزّع اللاعبين على الفريقين
        قبل بدء المباراة.
      </p>

      <div className="mt-8">
        <label htmlFor="nickname" className="flex items-center gap-2 text-sm font-bold">
          <UserRound className="h-4 w-4 text-primary" />
          اسمك المستعار في الغرفة
        </label>
        <Input
          id="nickname"
          value={nickname}
          onChange={(event) => setNickname(event.target.value.slice(0, 20))}
          maxLength={20}
          placeholder="مثال: صقر"
          className="mt-3 h-12 rounded-2xl border-white/10 bg-black/30 text-base font-bold"
        />
      </div>

      <div className="mt-6 space-y-3">
        {options.map((option) => (
          <button
            key={option.size}
            type="button"
            onClick={() => setTeamSize(option.size)}
            className={cn(
              "w-full rounded-3xl border p-5 text-start transition-all",
              teamSize === option.size
                ? "border-primary/60 bg-primary/10 glow-soft"
                : "border-white/10 bg-white/[0.02] hover:border-white/20",
            )}
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-base font-extrabold">{option.title}</p>
                <p className="mt-1 text-xs text-muted-foreground">{option.desc}</p>
              </div>
              <span className="flex items-center gap-1.5 rounded-full bg-white/5 px-3 py-1 text-xs font-bold text-foreground/80">
                <Users className="h-3.5 w-3.5" />
                {option.badge}
              </span>
            </div>
          </button>
        ))}
      </div>

      <div className="mt-6">
        <p className="flex items-center gap-2 text-sm font-bold">
          <ListOrdered className="h-4 w-4 text-primary" />
          عدد الجولات
        </p>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {[3, 5, 7].map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setRounds(option)}
              className={cn(
                "h-12 rounded-2xl border text-sm font-extrabold transition-colors",
                rounds === option
                  ? "border-primary/60 bg-primary/10 text-foreground"
                  : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20",
              )}
            >
              {option} جولات
            </button>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">
          كل جولة تحدٍ مختلف، وينتقل اللعب للجولة التالية تلقائياً بعد انتهائها.
        </p>
      </div>

      <div className="mt-6">
        <p className="flex items-center gap-2 text-sm font-bold">
          <Clock className="h-4 w-4 text-primary" />
          وضع وقت المباراة
        </p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setTimerMode("timed")}
            className={cn(
              "rounded-2xl border p-4 text-start transition-colors",
              timerMode === "timed"
                ? "border-primary/60 bg-primary/10"
                : "border-white/10 bg-white/[0.02] hover:border-white/20",
            )}
          >
            <span className="flex items-center gap-2 text-xs font-extrabold">
              <Clock className="h-3.5 w-3.5" />
              محدد بوقت
            </span>
            <span className="mt-1 block text-[10px] leading-relaxed text-muted-foreground">
              مؤقت تنازلي في كل جولة، وتنتهي الجولة عند نهاية الوقت أو حل التحدي.
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTimerMode("open")}
            className={cn(
              "rounded-2xl border p-4 text-start transition-colors",
              timerMode === "open"
                ? "border-primary/60 bg-primary/10"
                : "border-white/10 bg-white/[0.02] hover:border-white/20",
            )}
          >
            <span className="flex items-center gap-2 text-xs font-extrabold">
              <InfinityIcon className="h-3.5 w-3.5" />
              مفتوح بدون مؤقت
            </span>
            <span className="mt-1 block text-[10px] leading-relaxed text-muted-foreground">
              تستمر الجولة حتى الإجابة الصحيحة، ولك إنهاؤها يدوياً إن تعطّل الحل.
            </span>
          </button>
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">
          يُحدَّد وضع الوقت قبل بدء المباراة فقط ولا يمكن تغييره بعدها.
        </p>
      </div>

      <div className="mt-6 rounded-3xl border border-white/10 bg-white/[0.02] p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-sm font-bold">
              <Sparkles className="h-4 w-4 text-primary" />
              القدرات الخاصة
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
              اختيارية: قدرة واحدة لكل فريق في الجولة، وكل قدرة مرة واحدة في المباراة. اتركها متوقفة لمباراة كلاسيكية.
            </p>
          </div>
          <Switch checked={powersEnabled} onCheckedChange={setPowersEnabled} aria-label="تفعيل القدرات الخاصة" />
        </div>

        {powersEnabled && (
          <div className="mt-4 grid gap-2">
            {POWER_META.map((item) => {
              const active = allowedPowers.includes(item.key);
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() =>
                    setAllowedPowers((current) =>
                      current.includes(item.key)
                        ? current.filter((key) => key !== item.key)
                        : [...current, item.key],
                    )
                  }
                  className={cn(
                    "rounded-2xl border px-4 py-3 text-start transition-colors",
                    active ? "border-primary/50 bg-primary/10" : "border-white/10 bg-black/20 opacity-60",
                  )}
                >
                  <span className="flex items-center justify-between gap-2 text-xs font-extrabold">
                    {item.title}
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[9px] font-bold",
                        active ? "bg-primary/20 text-primary" : "bg-white/5 text-muted-foreground",
                      )}
                    >
                      {active ? "مفعّلة" : "متوقفة"}
                    </span>
                  </span>
                  <span className="mt-1 block text-[10px] text-muted-foreground">{item.desc}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="mt-4 flex items-start justify-between gap-3 rounded-3xl border border-white/10 bg-white/[0.02] p-5">
        <div>
          <p className="flex items-center gap-2 text-sm font-bold">
            <Ghost className="h-4 w-4 text-primary" />
            المخرب السري
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            اختياري: لاعب واحد يُختار عشوائياً ويعمل على تعطيل فريقه دون أن يُكتشف، ويصوّت الجميع على هويته بعد المباراة.
            يحتاج ٣ لاعبين بشريين على الأقل.
          </p>
        </div>
        <Switch checked={saboteurEnabled} onCheckedChange={setSaboteurEnabled} aria-label="تفعيل المخرب السري" />
      </div>

      <div className="mt-4 flex items-start justify-between gap-3 rounded-3xl border border-white/10 bg-white/[0.02] p-5">
        <div>
          <p className="flex items-center gap-2 text-sm font-bold">
            <Gavel className="h-4 w-4 text-primary" />
            وضع الحكم
          </p>
          <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
            اختياري: عضو إضافي يدير الجولات ويرى تفاصيل اللغز والإجابة الصحيحة، ولا يُحسب ضمن الفريقين ولا يحصل على نقاط.
            تبدأ أنت كحكم، ويمكنك تسليم التحكيم لأي لاعب في غرفة الانتظار.
          </p>
        </div>
        <Switch checked={refereeEnabled} onCheckedChange={setRefereeEnabled} aria-label="تفعيل وضع الحكم" />
      </div>

      {error && (
        <p className="mt-4 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-semibold text-rose-300">
          {error}
        </p>
      )}

      <Button
        onClick={handleCreate}
        disabled={busy}
        size="lg"
        className="mt-8 h-14 w-full rounded-2xl text-base font-extrabold glow-primary"
      >
        {busy ? "جارٍ إنشاء الغرفة…" : "إنشاء الغرفة والحصول على الكود"}
      </Button>
    </main>
  );
}