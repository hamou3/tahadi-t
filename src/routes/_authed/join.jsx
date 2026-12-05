import { useEffect, useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Hash, UserRound } from "lucide-react";
import { joinRoom } from "@/lib/game-fns";
import { useAuth } from "@/lib/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { displayName } from "@/lib/user-name";

export const Route = createFileRoute("/_authed/join")({
  validateSearch: (search) => ({ code: typeof search.code === "string" ? search.code : undefined }),
  head: () => ({ meta: [{ title: "الانضمام إلى غرفة | تحدي التفاهم" }] }),
  component: JoinRoomPage,
});

function JoinRoomPage() {
  const join = useServerFn(joinRoom);
  const navigate = useNavigate();
  const { user } = useAuth();
  const search = Route.useSearch();
  const [code, setCode] = useState(() =>
    String(search?.code || "")
      .replace(/[^0-9٠-٩]/g, "")
      .slice(0, 6),
  );
  const [nickname, setNickname] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setNickname((current) => current || displayName(user, ""));
  }, [user]);

  async function handleJoin(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const result = await join({ data: { code, nickname } });
      if (!result?.ok) {
        setError(result?.error || "تعذّر الانضمام إلى الغرفة.");
        return;
      }
      navigate({ to: "/room/$roomId", params: { roomId: result.roomId } });
    } catch {
      setError("تعذّر الاتصال بالخادم. تحقق من اتصالك بالإنترنت.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-lg px-5 pb-20 pt-12">
      <h1 className="text-3xl font-black sm:text-4xl">الانضمام إلى غرفة</h1>
      <p className="mt-3 text-sm text-muted-foreground">أدخل كود الغرفة المكوّن من ٦ أرقام الذي حصلت عليه من صديقك.</p>

      <form onSubmit={handleJoin} className="surface mt-8 rounded-3xl p-6">
        <label htmlFor="room-code" className="flex items-center gap-2 text-sm font-bold">
          <Hash className="h-4 w-4 text-primary" />
          كود الغرفة
        </label>
        <Input
          id="room-code"
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/[^0-9٠-٩]/g, "").slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          placeholder="123456"
          dir="ltr"
          className="mt-3 h-16 rounded-2xl border-white/10 bg-black/40 text-center text-3xl font-extrabold tracking-[0.5em] placeholder:tracking-[0.3em] placeholder:text-muted-foreground/40"
        />

        <label htmlFor="nickname" className="mt-6 flex items-center gap-2 text-sm font-bold">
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

        {error && (
          <p className="mt-4 rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-semibold text-rose-300">
            {error}
          </p>
        )}

        <Button
          type="submit"
          disabled={busy || code.length !== 6}
          size="lg"
          className="mt-6 h-14 w-full rounded-2xl text-base font-extrabold glow-primary"
        >
          {busy ? "جارٍ الانضمام…" : "انضمام إلى الغرفة"}
        </Button>
      </form>
    </main>
  );
}