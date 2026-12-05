import { Link, createFileRoute } from "@tanstack/react-router";
import { WifiOff } from "lucide-react";
import { usePartyState } from "@/components/party/usePartyState";
import PartyLobby from "@/components/party/PartyLobby";
import DrawTurnView from "@/components/party/DrawTurnView";
import WaveTurnView from "@/components/party/WaveTurnView";
import TabooTurnView from "@/components/party/TabooTurnView";
import SideTurnView from "@/components/party/SideTurnView";
import CourtTurnView from "@/components/party/CourtTurnView";
import SilentTurnView from "@/components/party/SilentTurnView";
import PartyResults from "@/components/party/PartyResults";
import PartyChat from "@/components/party/PartyChat";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authed/party/$partyId")({
  head: () => ({ meta: [{ title: "لعبة جارية | تحدي التفاهم" }] }),
  component: PartyPage,
});

function PartyPage() {
  const { partyId } = Route.useParams();
  const { state, error, loading, refresh, offset } = usePartyState(partyId);

  if (loading && !state) {
    return (
      <div className="mx-auto max-w-2xl space-y-3 px-5 py-10">
        <div className="h-8 w-40 animate-pulse rounded-xl bg-white/5" />
        <div className="h-40 animate-pulse rounded-3xl bg-white/5" />
        <div className="h-56 animate-pulse rounded-3xl bg-white/5" />
      </div>
    );
  }

  if (error && !state) {
    return (
      <div className="mx-auto max-w-md px-5 py-20 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-destructive/15 text-rose-300">
          <WifiOff className="h-5 w-5" />
        </span>
        <p className="mt-4 text-base font-extrabold">{error}</p>
        <Button asChild variant="outline" className="mt-6 rounded-2xl">
          <Link to="/party">كل الألعاب</Link>
        </Button>
      </div>
    );
  }

  if (!state) return null;

  const withChat = (node) => (
    <>
      {node}
      <PartyChat partyId={partyId} allowTeam />
    </>
  );

  if (state.party.status === "waiting") {
    return withChat(<PartyLobby state={state} partyId={partyId} onRefresh={refresh} />);
  }

  if (state.party.status === "finished") {
    return <PartyResults state={state} />;
  }

  if (!state.turn) {
    return (
      <div className="mx-auto max-w-md px-5 py-24 text-center">
        <p className="text-sm font-extrabold">بننقل للدور التالي…</p>
      </div>
    );
  }

  if (state.party.mode === "draw") {
    return withChat(<DrawTurnView key={state.turn.id} state={state} partyId={partyId} offsetMs={offset} onRefresh={refresh} />);
  }

  if (state.party.mode === "taboo") {
    return withChat(<TabooTurnView key={state.turn.id} state={state} partyId={partyId} offsetMs={offset} onRefresh={refresh} />);
  }

  if (state.party.mode === "side") {
    return withChat(<SideTurnView key={state.turn.id} state={state} partyId={partyId} offsetMs={offset} onRefresh={refresh} />);
  }

  if (state.party.mode === "court") {
    return withChat(<CourtTurnView key={state.turn.id} state={state} partyId={partyId} offsetMs={offset} onRefresh={refresh} />);
  }

  if (state.party.mode === "silent") {
    return withChat(<SilentTurnView key={state.turn.id} state={state} partyId={partyId} offsetMs={offset} onRefresh={refresh} />);
  }

  return withChat(<WaveTurnView key={state.turn.id} state={state} partyId={partyId} offsetMs={offset} onRefresh={refresh} />);
}