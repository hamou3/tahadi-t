import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bot, Loader2, LogOut, Play, Plus, Trash2, Users } from "lucide-react";
import {
  addPartyBots,
  leaveParty,
  movePartyPlayer,
  removePartyBots,
  renamePartyTeam,
  startParty,
} from "@/lib/party-fns";
import PartyCode from "@/components/party/PartyCode";
import { PARTY_MODES, partyModeTitle } from "@/components/party/mode-meta";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

function TeamColumn({ team, label, players, canManage, onMove, onRename }) {
  const [name, setName] = useState(label);
  const tone = team === "A" ? "border-violet-400/30 bg-violet-400/[0.06]" : "border-sky-400/30 bg-sky-400/[0.06]";
  const members = players.filter((player) => player.team === team);
  const other = team === "A" ? "B" : "A";

  return (
    <div className={cn("rounded-3xl border p-4", tone)}>
      <div className="flex items-center justify-between gap-2">
        {canManage ? (
          <div className="flex min-w-0 flex-1 items-center gap-1.5">
            <Input
              value={name}
              onChange={(event) => setName(event.target.value.slice(0, 20))}
              onBlur={() => name.trim().length >= 2 && name !== label && onRename(team, name.trim())}
              className="h-8 min-w-0 rounded-xl border-white/10 bg-black/25 px-2 text-xs font-extrabold"
            />
          </div>
        ) : (
          <p className="truncate text-sm font-extrabold">{label}</p>
        )}
        <span className="shrink-0 rounded-full bg-black/25 px-2 py-0.5 text-[10px] font-extrabold">
          {members.length}
        </span>
      </div>

      <div className="mt-3 space-y-1.5">
        {members.map((player) => (
          <div
            key={player.id}
            className="flex items-center gap-2 rounded-xl bg-black/20 px-2.5 py-2 text-[11px] font-bold"
          >
            <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/10 text-[10px] font-black">
              {player.isBot ? <Bot className="h-3.5 w-3.5" /> : player.name.slice(0, 1)}
            </span>
            <span className="min-w-0 flex-1 truncate">{player.name}</span>
            {player.isMe ? <span className="text-[9px] font-extrabold text-primary">أنت</span> : null}
            {player.isHost ? <span className="text-[9px] font-extrabold text-amber-200">مضيف</span> : null}
            {canManage ? (
              <button
                type="button"
                onClick={() => onMove(player.id, other)}
                className="rounded-md px-1.5 py-0.5 text-[9px] font-extrabold text-muted-foreground hover:bg-white/10"
              >
                نقل
              </button>
            ) : null}
          </div>
        ))}
        {!members.length ? (
          <p className="rounded-xl border border-dashed border-white/10 px-2.5 py-4 text-center text-[10px] text-muted-foreground">
            فريق فاضي — محتاج لاعب واحد على الأقل
          </p>
        ) : null}
      </div>
    </div>
  );
}

export default function PartyLobby({ state, partyId, onRefresh }) {
  const { party, me, players } = state;
  const navigate = useNavigate();
  const move = useServerFn(movePartyPlayer);
  const rename = useServerFn(renamePartyTeam);
  const bots = useServerFn(addPartyBots);
  const clearBots = useServerFn(removePartyBots);
  const start = useServerFn(startParty);
  const leave = useServerFn(leaveParty);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function run(fn, payload) {
    setBusy(true);
    setNotice("");
    try {
      const result = await fn({ data: payload });
      if (!result?.ok) setNotice(result?.error || "تعذّر تنفيذ الطلب.");
      await onRefresh();
    } catch {
      setNotice("تعذّر الاتصال بالخادم. حاول تاني.");
    } finally {
      setBusy(false);
    }
  }

  async function leavePartyNow() {
    await leave({ data: { partyId } }).catch(() => null);
    navigate({ to: "/party" });
  }

  const canStart = players.some((player) => player.team === "A") && players.some((player) => player.team === "B");

  return (
    <main className="mx-auto max-w-3xl px-4 pb-24 pt-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">{partyModeTitle(party.mode)}</h1>
          <p className="mt-1 text-[11px] font-bold text-muted-foreground">
            {party.teamMode === "rooms"
              ? `الفرق منقولة من غرفة ${party.sourceRoomCode}`
              : "غرفة مستقلة — التوزيع تلقائي ومتوازن"}
            {" · "}
            {party.rounds} {PARTY_MODES[party.mode]?.unit || "جولات"}
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="shrink-0 rounded-full text-[11px] font-bold text-muted-foreground"
          onClick={leavePartyNow}
        >
          <LogOut className="h-4 w-4" />
          مغادرة
        </Button>
      </div>

      <div className="mt-4">
        <PartyCode code={party.code} />
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <TeamColumn
          team="A"
          label={party.teamNames.A}
          players={players}
          canManage={me.isHost}
          onMove={(playerId, team) => run(move, { partyId, playerId, team })}
          onRename={(team, name) => run(rename, { partyId, team, name })}
        />
        <TeamColumn
          team="B"
          label={party.teamNames.B}
          players={players}
          canManage={me.isHost}
          onMove={(playerId, team) => run(move, { partyId, playerId, team })}
          onRename={(team, name) => run(rename, { partyId, team, name })}
        />
      </div>

      {me.isHost ? (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              className="rounded-full text-[11px] font-extrabold"
              disabled={busy || players.length >= 10}
              onClick={() => run(bots, { partyId, count: 1 })}
            >
              <Plus className="h-3.5 w-3.5" />
              منافس افتراضي
            </Button>
            {players.some((player) => player.isBot) ? (
              <Button
                variant="ghost"
                size="sm"
                className="rounded-full text-[11px] font-bold text-muted-foreground"
                disabled={busy}
                onClick={() => run(clearBots, { partyId })}
              >
                <Trash2 className="h-3.5 w-3.5" />
                حذف المنافسين
              </Button>
            ) : null}
          </div>

          <Button
            className="h-14 w-full rounded-2xl text-base font-extrabold glow-primary"
            disabled={busy || !canStart}
            onClick={() => run(start, { partyId })}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            ابدأ اللعب
          </Button>
          {!canStart ? (
            <p className="text-center text-[11px] font-bold text-amber-200">كل فريق محتاج لاعب واحد على الأقل.</p>
          ) : null}
        </div>
      ) : (
        <div className="mt-4 rounded-3xl border border-white/10 bg-white/[0.02] p-5 text-center">
          <Users className="mx-auto h-5 w-5 text-primary" />
          <p className="mt-2 text-sm font-extrabold">استنى المضيف يبدأ اللعبة</p>
          <p className="mt-1 text-[11px] text-muted-foreground">شارك الكود مع أصحابك عشان ينضموا.</p>
        </div>
      )}

      {notice ? <p className="mt-3 text-center text-[11px] font-bold text-rose-300">{notice}</p> : null}
    </main>
  );
}