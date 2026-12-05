import { useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, KeyRound, Loader2, Skull } from "lucide-react";
import { createShak, joinShak } from "@/lib/shak-fns";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { displayName } from "@/lib/user-name";

export const Route = createFileRoute("/_authed/party/shak/")({
  ssr: false,
  head: () => ({ meta: [{ title: "أشك | تحدي التفاهم" }] }),
  component: ShakSetupPage,
});

function ShakSetupPage() {
  const create = useServerFn(createShak);
  const join = useServerFn(joinShak);
  const navigate = useNavigate();
  const { user } = useAuth();
  const [nickname, setNickname] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setNickname((current) => current || displayName(user, ""));
  }, [user]);

  async function startNew() {
    setBusy("create");
    setError("");
    try {
      const result = await create({ data: { nickname } });
      if (!result?.ok) {
        setError(result?.error || "تعذّر إنشاء اللعبة.");
        return;
      }
      navigate({ to: "/party/shak/$partyId", params: { partyId: result.partyId } });
    } catch {
      setError("تعذّر الاتصال بالخادم.");
    } finally {
      setBusy("");
    }
  }

  async function joinByCode() {
    setBusy("join");
    setError("");
    try {
      const result = await join({ data: { code, nickname } });
      if (!result?.ok) {
        setError(result?.error || "تعذّر الانضمام.");
        return;
      }
      navigate({ to: "/party/shak/$partyId", params: { partyId: result.partyId } });
    } catch {
      setError("تعذّر الاتصال بالخادم.");
    } finally {
      setBusy("");
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-5 pb-24 pt-8">
      <Button asChild variant="ghost" size="sm" className="rounded-full text-[11px] font-bold text-muted-foreground">
        <Link to="/party">
          <ArrowLeft className="h-3.5 w-3.5" />
          كل الألعاب
        </Link>
      </Button>

      <div className="mt-4 flex items-start gap-3">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-rose-500/15 text-rose-300">
          <Skull className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-2xl font-black">أشك</h1>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
            كوتشينة وشك لكل لاعب على جهازه، من ٢ لـ٤ لاعبين. الجولة بتحدد النوع، وكل واحد ينزل من ورقة لـ٣
            ويدّعي إنهم من النوع ده — واللي يشك غلط بيضغط زناد مسدس فيه طلقة واحدة.
          </p>
        </div>
      </div>

      <div className="mt-6">
        <label htmlFor="shak-nickname" className="text-sm font-bold">
          اسمك في اللعبة
        </label>
        <Input
          id="shak-nickname"
          value={nickname}
          onChange={(event) => setNickname(event.target.value.slice(0, 20))}
          maxLength={20}
          placeholder="مثال: صقر"
          className="mt-2 h-12 rounded-2xl border-white/10 bg-black/30 text-base font-bold"
        />
      </div>

      <Button
        onClick={startNew}
        disabled={busy === "create"}
        className="mt-4 h-14 w-full rounded-2xl text-base font-extrabold glow-primary"
      >
        {busy === "create" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Skull className="h-4 w-4" />}
        افتح طرابيزة جديدة
      </Button>

      <div className="mt-6 rounded-3xl border border-white/10 bg-white/[0.02] p-5">
        <p className="flex items-center gap-2 text-sm font-extrabold">
          <KeyRound className="h-4 w-4 text-primary" />
          عندك كود؟
        </p>
        <div className="mt-3 flex gap-2">
          <Input
            value={code}
            onChange={(event) => setCode(event.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
            placeholder="كود اللعبة (٦ أرقام)"
            inputMode="numeric"
            maxLength={6}
            className="h-12 rounded-2xl border-white/10 bg-black/30 text-center text-base font-black tracking-[0.3em]"
          />
          <Button
            onClick={joinByCode}
            disabled={busy === "join" || code.length !== 6}
            className="h-12 shrink-0 rounded-2xl px-5 font-extrabold"
          >
            {busy === "join" ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            انضم
          </Button>
        </div>
      </div>

      {error ? (
        <p className="mt-4 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-semibold text-rose-300">
          {error}
        </p>
      ) : null}
    </main>
  );
}