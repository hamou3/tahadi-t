import { useState } from "react";
import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { WifiOff } from "lucide-react";
import { leaveRoom, movePlayer, randomizeTeams, setCaptain, setTeamName, startGame } from "@/lib/game-fns";
import { addBots, clearBots } from "@/lib/bot-fns";
import { setReferee, setRefereeMode } from "@/lib/referee-fns";
import { useRoomState } from "@/components/game/useRoomState";
import LobbyView from "@/components/game/LobbyView";
import RoundView from "@/components/game/RoundView";
import RefereeView from "@/components/game/RefereeView";
import ResultsView from "@/components/game/ResultsView";
import RoomChat from "@/components/game/RoomChat";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authed/room/$roomId")({
  head: () => ({ meta: [{ title: "غرفة اللعب | تحدي التفاهم" }] }),
  component: RoomPage,
});

function RoomPage() {
  const { roomId } = Route.useParams();
  const { state, error, loading, refresh, offset } = useRoomState(roomId);
  const start = useServerFn(startGame);
  const leave = useServerFn(leaveRoom);
  const move = useServerFn(movePlayer);
  const captain = useServerFn(setCaptain);
  const nameTeam = useServerFn(setTeamName);
  const randomize = useServerFn(randomizeTeams);
  const refereeMode = useServerFn(setRefereeMode);
  const pickReferee = useServerFn(setReferee);
  const addBotsFn = useServerFn(addBots);
  const clearBotsFn = useServerFn(clearBots);
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function handleStart() {
    setBusy(true);
    setMessage("");
    try {
      const result = await start({ data: { roomId } });
      if (!result?.ok) setMessage(result?.error || "تعذّر بدء المباراة.");
      await refresh();
    } catch {
      setMessage("تعذّر الاتصال بالخادم. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  async function handleLeave() {
    await leave({ data: { roomId } }).catch(() => null);
    navigate({ to: "/" });
  }

  async function run(fn, payload) {
    setBusy(true);
    setMessage("");
    try {
      const result = await fn({ data: payload });
      if (!result?.ok) setMessage(result?.error || "تعذّر تنفيذ الطلب.");
      await refresh();
    } catch {
      setMessage("تعذّر الاتصال بالخادم. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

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
          <Link to="/">العودة إلى الرئيسية</Link>
        </Button>
      </div>
    );
  }

  if (!state) return null;

  const view =
    state.room.status === "waiting" ? (
      <LobbyView
        state={state}
        onStart={handleStart}
        onLeave={handleLeave}
        onMove={(playerId, team) => run(move, { roomId, playerId, team })}
        onCaptain={(playerId) => run(captain, { roomId, playerId })}
        onRandom={() => run(randomize, { roomId })}
        onAddBots={(payload) => run(addBotsFn, { roomId, ...payload })}
        onFillBots={(payload) => run(addBotsFn, { roomId, fill: true, ...payload })}
        onSoloBots={(payload) => run(addBotsFn, { roomId, solo: true, ...payload })}
        onClearBots={() => run(clearBotsFn, { roomId })}
        onToggleReferee={(enabled) => run(refereeMode, { roomId, enabled })}
        onPickReferee={(playerId) => run(pickReferee, { roomId, playerId })}
        onTeamName={(team, name) => run(nameTeam, { roomId, team, name })}
        busy={busy}
        message={message}
      />
    ) : state.room.status === "playing" ? (
      state.me.isReferee ? (
        <RefereeView state={state} roomId={roomId} offsetMs={offset} onRefresh={refresh} />
      ) : (
        <RoundView state={state} roomId={roomId} offsetMs={offset} onRefresh={refresh} onLeave={handleLeave} />
      )
    ) : (
      <ResultsView state={state} onRefresh={refresh} />
    );

  return (
    <>
      {view}
      <RoomChat roomId={roomId} me={state.me} status={state.room.status} />
    </>
  );
}