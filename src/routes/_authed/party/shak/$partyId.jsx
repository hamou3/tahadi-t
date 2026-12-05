import { useEffect, useRef, useState } from "react";
import { Link, createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { WifiOff } from "lucide-react";
import { getShakState } from "@/lib/shak-fns";
import ShakLobby from "@/components/party/shak/ShakLobby";
import ShakTable from "@/components/party/shak/ShakTable";
import PartyChat from "@/components/party/PartyChat";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authed/party/shak/$partyId")({
  ssr: false,
  head: () => ({ meta: [{ title: "أشك | تحدي التفاهم" }] }),
  component: ShakPage,
});

function ShakPage() {
  const { partyId } = Route.useParams();
  const load = useServerFn(getShakState);
  const [state, setState] = useState(null);
  const [error, setError] = useState("");

  async function refresh() {
    try {
      const result = await load({ data: { partyId } });
      if (result?.ok) {
        setState(result.state);
        setError("");
      } else {
        setError(result?.error || "تعذّر تحميل اللعبة.");
      }
    } catch {
      setError("تعذّر الاتصال بالخادم.");
    }
  }

  const started = useRef(false);

  useEffect(() => {
    if (started.current) return undefined;
    started.current = true;
    refresh();
    const timer = setInterval(refresh, 2500);
    return () => {
      clearInterval(timer);
      started.current = false;
    };
  }, [partyId]);

  if (error && !state) {
    return (
      <div className="mx-auto max-w-md px-5 py-20 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-destructive/15 text-rose-300">
          <WifiOff className="h-5 w-5" />
        </span>
        <p className="mt-4 text-base font-extrabold">{error}</p>
        <Button asChild variant="outline" className="mt-6 rounded-2xl">
          <Link to="/party/shak">رجوع لأشك</Link>
        </Button>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="mx-auto max-w-2xl space-y-3 px-5 py-10">
        <div className="h-8 w-40 animate-pulse rounded-xl bg-white/5" />
        <div className="h-40 animate-pulse rounded-3xl bg-white/5" />
        <div className="h-56 animate-pulse rounded-3xl bg-white/5" />
      </div>
    );
  }

  return (
    <>
      {state.party.status === "waiting" ? (
        <ShakLobby state={state} partyId={partyId} onRefresh={refresh} />
      ) : (
        <ShakTable state={state} partyId={partyId} onRefresh={refresh} />
      )}
      <PartyChat partyId={partyId} allowTeam={false} />
    </>
  );
}