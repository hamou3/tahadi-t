import { useEffect, useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, KeyRound, Loader2 } from "lucide-react";
import { joinParty } from "@/lib/party-fns";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { displayName } from "@/lib/user-name";

export const Route = createFileRoute("/_authed/party/join")({
  validateSearch: (search) => ({ code: typeof search?.code === "string" ? search.code : undefined }),
  head: () => ({ meta: [{ title: "الانضمام للعبة | تحدي التفاهم" }] }),
  component: JoinPartyPage,
});

function JoinPartyPage() {
  const join = useServerFn(joinParty);
  const navigate = useNavigate();
  const { user } = useAuth();
  const { code: preset } = Route.useSearch();
  const [code, setCode] = useState("");
  const [nickname, setNickname] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (preset) setCode(String(preset).replace(/\D/g, "").slice(0, 6));
  }, [preset]);

  useEffect(() => {
    setNickname((current) => current || displayName(user, ""));
  }, [user]);

  async function handleJoin(event) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const result = await join({ data: { code, nickname } });
      if (!result?.ok) {
        setError(result?.error || "تعذّر الانضمام للعبة.");
        return;
      }
      navigate({ to: "/party/$partyId", params: { partyId: result.partyId } });
    } catch {
      setError("تعذّر الاتصال بالخادم. حاول تاني.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-5 pb-24 pt-8">
      <Button asChild variant="ghost" size="sm" className="rounded-full text-[11px] font-bold text-muted-foreground">
        <Link to="/party">
          <ArrowLeft className="h-3.5 w-3.5" />
          كل الألعاب
        </Link>
      </Button>

      <h1 className="mt-4 text-2xl font-black">انضم للعبة</h1>
      <p className="mt-1 text-[13px] text-muted-foreground">اكتب الكود اللي وصلك من صاحبك.</p>

      <form onSubmit={handleJoin} className="mt-6 space-y-4">
        <Input
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
          placeholder="000000"
          inputMode="numeric"
          maxLength={6}
          className="h-16 rounded-2xl border-white/10 bg-black/30 text-center text-2xl font-black tracking-[0.4em]"
        />
        <Input
          value={nickname}
          onChange={(event) => setNickname(event.target.value.slice(0, 20))}
          maxLength={20}
          placeholder="اسمك في اللعبة"
          className="h-12 rounded-2xl border-white/10 bg-black/30 text-base font-bold"
        />

        {error ? (
          <p className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-semibold text-rose-300">
            {error}
          </p>
        ) : null}

        <Button
          type="submit"
          disabled={busy || code.length !== 6}
          className="h-14 w-full rounded-2xl text-base font-extrabold glow-primary"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
          انضمام
        </Button>
      </form>
    </main>
  );
}