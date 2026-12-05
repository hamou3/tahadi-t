import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, LogOut, Play, Shuffle, UserRound } from "lucide-react";
import { prepareChallenges } from "@/lib/game-fns";
import RoomCode from "@/components/game/RoomCode";
import TeamCard from "@/components/game/TeamCard";
import PlayerName from "@/components/game/PlayerName";
import BotPanel from "@/components/game/BotPanel";
import RefereePanel from "@/components/game/RefereePanel";
import { TEAM_META } from "@/components/game/team-meta";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export default function LobbyView({
  state,
  onStart,
  onLeave,
  onMove,
  onCaptain,
  onRandom,
  onAddBots,
  onFillBots,
  onSoloBots,
  onClearBots,
  onToggleReferee,
  onPickReferee,
  onTeamName,
  busy,
  message,
}) {
  const { room, players, me } = state;
  const teamSize = Number(room.teamSize || 2);
  const needed = teamSize * 2;
  const refereePlayer = players.find((player) => player.isReferee) || null;
  const roster = players.filter((player) => !player.isReferee);
  const teamA = roster.filter((player) => player.team === "A");
  const teamB = roster.filter((player) => player.team === "B");
  const countA = teamA.length;
  const countB = teamB.length;
  const unassigned = roster.filter((player) => player.team !== "A" && player.team !== "B");
  const hasBot = roster.some((player) => player.isBot);
  const full = (team) => team.length === teamSize;
  const botFilled = (team, other) => hasBot && team.length >= 1 && team.some((player) => !player.isBot) && full(other);
  const complete =
    unassigned.length === 0 &&
    (!room.refereeEnabled || !!refereePlayer) &&
    ((full(teamA) && full(teamB)) || (full(teamA) && botFilled(teamB, teamA)) || (full(teamB) && botFilled(teamA, teamB)));
  const remaining = Math.max(0, needed - roster.length);

  // تجهيز الأسئلة: المحرك يولّد ألغازاً جديدة تكفي جولات المباراة قبل بدء اللعب.
  const roundsWanted = Math.min(9, Math.max(1, Number(room.rounds || 5)));
  const prepare = useServerFn(prepareChallenges);
  const prepareRef = useRef(prepare);
  const [prep, setPrep] = useState({ ready: null, needed: roundsWanted, pending: 0, stalled: false });

  useEffect(() => {
    prepareRef.current = prepare;
  }, [prepare]);

  useEffect(() => {
    if (!me.isHost) return undefined;
    let stopped = false;
    let attempts = 0;
    let inflight = false;
    let timer = null;
    // النداء الأول يفحص المكتبة فقط بسرعة، ثم تولّد النداءات التالية الألغاز الناقصة
    // في الخلفية دون أن تمنع بدء المباراة.
    let generate = false;
    const run = async () => {
      if (stopped || inflight) return;
      inflight = true;
      let result = null;
      try {
        result = await prepareRef.current({ data: { roomId: room.id, generate } });
      } catch {
        result = null;
      }
      inflight = false;
      generate = true;
      if (stopped) return;
      attempts += 1;
      if (!result?.ok) {
        setPrep((prev) => ({ ...prev, stalled: true }));
        stopped = true;
        clearInterval(timer);
        return;
      }
      const pending = Number(result.pending || 0);
      setPrep({ ready: result.ready, needed: result.needed, pending, stalled: false });
      const enough = result.ready >= result.needed;
      if (attempts >= 6 || (enough && pending === 0)) {
        stopped = true;
        clearInterval(timer);
      }
    };
    timer = setInterval(run, 4000);
    run();
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, [me.isHost, room.id]);

  // لا ننتظر ألغاز الأنواع الجديدة لبدء اللعب، يكفي توفر ألغاز تكفي الجولات.
  const preparing = me.isHost && !prep.stalled && (prep.ready === null || prep.ready < roundsWanted);

  return (
    <div className="mx-auto max-w-4xl space-y-5 px-5 pb-24 pt-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black sm:text-3xl">غرفة الانتظار</h1>
          <p className="mt-1 text-xs font-semibold text-muted-foreground">
            {roster.length} من {needed} لاعبين · {teamSize} لكل فريق · {room.rounds} جولات
            {room.powersEnabled ? " · القدرات مفعّلة" : ""}
            {room.saboteurEnabled ? " · المخرب مفعّل" : ""}
            {refereePlayer ? ` · الحكم: ${refereePlayer.name}` : room.refereeEnabled ? " · بانتظار الحكم" : ""}
          </p>
        </div>
        <Button variant="ghost" size="sm" onClick={onLeave} className="rounded-full text-muted-foreground">
          <LogOut className="h-4 w-4" />
          مغادرة
        </Button>
      </div>

      <RoomCode code={room.code} />

      <RefereePanel
        room={room}
        players={players}
        me={me}
        busy={busy}
        onToggle={onToggleReferee}
        onPick={onPickReferee}
      />

      {me.isHost && (
        <BotPanel
          room={room}
          players={players}
          busy={busy}
          onAdd={onAddBots}
          onFill={onFillBots}
          onSolo={onSoloBots}
          onClear={onClearBots}
        />
      )}

      {me.isHost && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.02] px-4 py-3">
          <p className="text-xs font-semibold text-muted-foreground">
            أنت مسؤول عن توزيع اللاعبين على الفريقين قبل بدء المباراة.
          </p>
          <Button
            size="sm"
            variant="outline"
            className="rounded-full"
            disabled={busy || !players.length}
            onClick={onRandom}
          >
            <Shuffle className="h-4 w-4" />
            توزيع عشوائي
          </Button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {["A", "B"].map((team) => (
          <TeamCard
            key={team}
            team={team}
            players={players.filter((player) => player.team === team)}
            teamSize={teamSize}
            isHost={me.isHost}
            busy={busy}
            otherFull={(team === "A" ? countB : countA) >= teamSize}
            onMove={onMove}
            onCaptain={onCaptain}
            teamName={room.teamNames?.[team] || ""}
            canName={room.namingTeam === team}
            locked={!!room.teamSquads?.[team]}
            onName={(name) => onTeamName?.(team, name)}
          />
        ))}
      </div>

      <div className="surface rounded-3xl p-5">
        <div className="flex items-center justify-between">
          <p className="text-sm font-extrabold">بانتظار التوزيع</p>
          <span className="text-[11px] font-bold text-muted-foreground">{unassigned.length} لاعب</span>
        </div>

        {unassigned.length === 0 ? (
          <p className="mt-3 text-xs text-muted-foreground">
            {players.length ? "كل اللاعبين موزّعون على الفريقين." : "لم ينضم أحد بعد. شارك الكود مع أصدقائك."}
          </p>
        ) : (
          <ul className="mt-3 space-y-2">
            {unassigned.map((player) => (
              <li
                key={player.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-black/30 px-3 py-2"
              >
                <PlayerName player={player} />
                {me.isHost && (
                  <span className="flex shrink-0 items-center gap-1.5">
                    <Button
                      variant="ghost"
                      size="sm"
                      className={cn("h-7 rounded-full px-2.5 text-[11px] font-bold", TEAM_META.A.chip)}
                      disabled={busy || countA >= teamSize}
                      onClick={() => onMove(player.id, "A")}
                    >
                      البنفسجي
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      className={cn("h-7 rounded-full px-2.5 text-[11px] font-bold", TEAM_META.B.chip)}
                      disabled={busy || countB >= teamSize}
                      onClick={() => onMove(player.id, "B")}
                    >
                      الأزرق
                    </Button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {message && (
        <p className="rounded-2xl border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm font-semibold text-rose-300">
          {message}
        </p>
      )}

      <div className="surface rounded-3xl p-5">
        {me.isHost ? (
          <>
            <Button
              onClick={onStart}
              disabled={!complete || busy || preparing}
              size="lg"
              className="h-14 w-full rounded-2xl text-base font-extrabold glow-primary"
            >
              {preparing ? <Loader2 className="h-5 w-5 animate-spin" /> : <Play className="h-5 w-5" />}
              {preparing
                ? "جارٍ تجهيز الأسئلة…"
                : complete
                  ? "بدء المباراة"
                  : room.refereeEnabled && !refereePlayer
                    ? "اختر حكماً للمباراة"
                    : remaining > 0
                      ? `بانتظار ${remaining} ${remaining === 1 ? "لاعب" : "لاعبين"}`
                      : "أكمل توزيع الفريقين"}
            </Button>
            <p className="mt-3 text-center text-[11px] text-muted-foreground">
              {preparing
                ? `ألغاز جاهزة ${prep.ready ?? 0} من ${roundsWanted} — المحرك يكتب ألغازاً جديدة`
                : "لا يمكن تغيير الفرق بعد بدء المباراة."}
            </p>
          </>
        ) : (
          <div className="flex flex-col items-center gap-2 py-3 text-center">
            <span className="animate-pulse-glow grid h-11 w-11 place-items-center rounded-full bg-primary/15 text-primary">
              <UserRound className="h-5 w-5" />
            </span>
            <p className="text-sm font-extrabold">بانتظار أن يبدأ المنشئ المباراة</p>
            <p className="text-[11px] text-muted-foreground">ستنتقل الشاشة تلقائياً عند بدء الجولة الأولى.</p>
          </div>
        )}
      </div>
    </div>
  );
}