import { useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, KeyRound, Loader2, Users } from "lucide-react";
import { createParty } from "@/lib/party-fns";
import { PARTY_MODES } from "@/components/party/mode-meta";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { displayName } from "@/lib/user-name";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authed/party/new/$mode")({
  head: () => ({ meta: [{ title: "تجهيز لعبة | تحدي التفاهم" }] }),
  component: NewPartyPage,
});

function NewPartyPage() {
  const { mode } = Route.useParams();
  const create = useServerFn(createParty);
  const navigate = useNavigate();
  const { user } = useAuth();
  const config = PARTY_MODES[mode];

  const [nickname, setNickname] = useState("");
  const [rounds, setRounds] = useState(0);
  const [contentSet, setContentSet] = useState("egyptian");
  const [teamMode, setTeamMode] = useState("solo");
  const [roomCode, setRoomCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setNickname((current) => current || displayName(user, ""));
  }, [user]);

  useEffect(() => {
    if (config && !rounds) setRounds(config.rounds[1].value);
  }, [config, rounds]);

  if (!config) {
    return (
      <main className="mx-auto max-w-md px-5 py-20 text-center">
        <p className="text-base font-extrabold">اللعبة المطلوبة مش موجودة.</p>
        <Button asChild variant="outline" className="mt-5 rounded-2xl">
          <Link to="/party">كل الألعاب</Link>
        </Button>
      </main>
    );
  }

  async function handleCreate() {
    setBusy(true);
    setError("");
    try {
      const result = await create({
        data: {
          mode,
          teamMode,
          roomCode: teamMode === "rooms" ? roomCode : undefined,
          rounds: rounds || config.rounds[1].value,
          contentSet: config.contentSets ? contentSet : undefined,
          nickname,
        },
      });
      if (!result?.ok) {
        setError(result?.error || "تعذّر إنشاء اللعبة. حاول تاني.");
        return;
      }
      navigate({ to: "/party/$partyId", params: { partyId: result.partyId } });
    } catch {
      setError("تعذّر إنشاء اللعبة. اتأكد من الاتصال بالإنترنت.");
    } finally {
      setBusy(false);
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
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary">
          <config.icon className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-2xl font-black">{config.title}</h1>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">{config.text}</p>
        </div>
      </div>

      <Button asChild variant="outline" className="mt-5 w-full rounded-2xl text-[11px] font-extrabold">
        <Link to="/party/local/$mode" params={{ mode }}>
          قعدة على جهاز واحد — من غير كود ولا غرفة
        </Link>
      </Button>

      <div className="mt-7">
        <label htmlFor="nickname" className="text-sm font-bold">
          اسمك في اللعبة
        </label>
        <Input
          id="nickname"
          value={nickname}
          onChange={(event) => setNickname(event.target.value.slice(0, 20))}
          maxLength={20}
          placeholder="مثال: صقر"
          className="mt-2 h-12 rounded-2xl border-white/10 bg-black/30 text-base font-bold"
        />
      </div>

      <div className="mt-6">
        <p className="text-sm font-bold">{config.unitTitle}</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {config.rounds.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setRounds(option.value)}
              className={cn(
                "h-12 rounded-2xl border text-sm font-extrabold transition-colors",
                rounds === option.value
                  ? "border-primary/60 bg-primary/10"
                  : "border-white/10 bg-white/[0.02] text-muted-foreground hover:border-white/20",
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-muted-foreground">{config.hint}</p>
      </div>

      {config.contentSets ? (
        <div className="mt-6">
          <p className="text-sm font-bold">المحتوى</p>
          <div className="mt-2 grid gap-2 sm:grid-cols-2">
            {config.contentSets.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setContentSet(option.value)}
                className={cn(
                  "rounded-2xl border p-4 text-start transition-colors",
                  contentSet === option.value
                    ? "border-primary/60 bg-primary/10"
                    : "border-white/10 bg-white/[0.02] hover:border-white/20",
                )}
              >
                <span className="text-xs font-extrabold">{option.label}</span>
                <span className="mt-1 block text-[10px] leading-relaxed text-muted-foreground">{option.hint}</span>
              </button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="mt-6">
        <p className="text-sm font-bold">نظام الفرق</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setTeamMode("rooms")}
            className={cn(
              "rounded-2xl border p-4 text-start transition-colors",
              teamMode === "rooms" ? "border-primary/60 bg-primary/10" : "border-white/10 bg-white/[0.02] hover:border-white/20",
            )}
          >
            <span className="flex items-center gap-2 text-xs font-extrabold">
              <Users className="h-3.5 w-3.5" />
              فرق غرفة الانتظار
            </span>
            <span className="mt-1 block text-[10px] leading-relaxed text-muted-foreground">
              ننقل اللاعبين وأسماء الفرق من غرفة كلاسيكية لسه في الانتظار.
            </span>
          </button>
          <button
            type="button"
            onClick={() => setTeamMode("solo")}
            className={cn(
              "rounded-2xl border p-4 text-start transition-colors",
              teamMode === "solo" ? "border-primary/60 bg-primary/10" : "border-white/10 bg-white/[0.02] hover:border-white/20",
            )}
          >
            <span className="flex items-center gap-2 text-xs font-extrabold">
              <KeyRound className="h-3.5 w-3.5" />
              غرفة مستقلة
            </span>
            <span className="mt-1 block text-[10px] leading-relaxed text-muted-foreground">
              كود جديد، والتوزيع تلقائي ومتوازن بين الفريقين.
            </span>
          </button>
        </div>

        {teamMode === "rooms" ? (
          <Input
            value={roomCode}
            onChange={(event) => setRoomCode(event.target.value.slice(0, 6))}
            placeholder="كود غرفة الانتظار (٦ أرقام)"
            inputMode="numeric"
            maxLength={6}
            className="mt-3 h-12 rounded-2xl border-white/10 bg-black/30 text-center text-base font-black tracking-[0.3em]"
          />
        ) : null}
      </div>

      {error ? (
        <p className="mt-4 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-semibold text-rose-300">
          {error}
        </p>
      ) : null}

      <Button
        onClick={handleCreate}
        disabled={busy || (teamMode === "rooms" && roomCode.length !== 6)}
        className="mt-7 h-14 w-full rounded-2xl text-base font-extrabold glow-primary"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        إنشاء اللعبة والحصول على الكود
      </Button>
    </main>
  );
}