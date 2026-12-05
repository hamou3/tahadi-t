import { useEffect, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Eye, Loader2, LogOut, ShieldQuestion, Trophy } from "lucide-react";
import { challengeShak, leaveShak, playShakCards } from "@/lib/shak-fns";
import { playShot } from "@/lib/gun-sound";
import ShakCard from "@/components/party/shak/ShakCard";
import ShakRevolver from "@/components/party/shak/ShakRevolver";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** طرابيزة «أشك»: النوع المطلوب، الورق في إيدك، والشك بمسدس. */
export default function ShakTable({ state, partyId, onRefresh }) {
  const { party, me, players, lastPlay, reveal } = state;
  const navigate = useNavigate();
  const play = useServerFn(playShakCards);
  const challenge = useServerFn(challengeShak);
  const leave = useServerFn(leaveShak);
  const [selected, setSelected] = useState([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [left, setLeft] = useState(0);

  useEffect(() => {
    const tick = () => {
      const ends = party.phaseEndsAt ? new Date(party.phaseEndsAt).getTime() : 0;
      setLeft(ends ? Math.max(0, Math.ceil((ends - Date.now()) / 1000)) : 0);
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [party.phaseEndsAt]);

  const revealKey = reveal ? `${reveal.loserId}-${reveal.trigger}` : "";
  useEffect(() => {
    if (reveal) playShot(!!reveal.eliminated);
  }, [revealKey]);

  useEffect(() => {
    setSelected([]);
  }, [party.turnUserId, party.roundIndex]);

  async function run(fn, payload) {
    setBusy(true);
    setNotice("");
    try {
      const result = await fn({ data: payload });
      if (!result?.ok) setNotice(result?.error || "تعذّر تنفيذ الطلب.");
      else setSelected([]);
      await onRefresh();
    } catch {
      setNotice("تعذّر الاتصال بالخادم. حاول تاني.");
    } finally {
      setBusy(false);
    }
  }

  const toggle = (card) => {
    setSelected((current) =>
      current.includes(card)
        ? current.filter((item) => item !== card)
        : current.length >= 3
          ? current
          : [...current, card],
    );
  };

  const finished = party.status === "finished";
  const turnPlayer = players.find((player) => player.userId === party.turnUserId);

  if (finished) {
    return (
      <main className="mx-auto max-w-xl px-4 pb-24 pt-10 text-center">
        <Trophy className="mx-auto h-8 w-8 text-amber-300" />
        <h1 className="mt-3 text-2xl font-black">{party.winnerName || "حد كسب"} كسب اللعبة</h1>
        <p className="mt-1 text-[11px] font-bold text-muted-foreground">آخر واحد فاضل على الطرابيزة.</p>
        <div className="mt-5 space-y-2 text-start">
          {players.map((player) => (
            <div key={player.id} className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-3 py-2">
              <span className="text-[11px] font-extrabold">{player.name}</span>
              <ShakRevolver trigger={player.trigger} liveAt={player.liveAt} alive={player.alive} compact />
            </div>
          ))}
        </div>
        <Button className="mt-6 h-12 w-full rounded-2xl font-extrabold" onClick={() => navigate({ to: "/party/shak" })}>
          لعبة جديدة
        </Button>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-3xl px-4 pb-28 pt-5">
      <div className="flex items-center justify-between gap-2">
        <span className="rounded-full bg-black/30 px-3 py-1 text-[11px] font-extrabold">
          جولة {party.roundIndex}
        </span>
        <span className="rounded-full bg-amber-400/15 px-3 py-1 text-[11px] font-extrabold text-amber-200">
          النوع المطلوب: {party.declaredRank}
        </span>
        <span className={cn("rounded-xl px-3 py-1 text-sm font-black", left <= 8 ? "bg-rose-500/20 text-rose-200" : "bg-primary/15 text-primary")}>
          {left}
        </span>
      </div>

      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {players.map((player) => (
          <div
            key={player.id}
            className={cn(
              "flex items-center gap-2 rounded-2xl border px-3 py-2",
              player.alive ? "border-white/10 bg-white/[0.03]" : "border-rose-400/25 bg-rose-500/5 opacity-70",
              player.isTurn && "border-primary/60 bg-primary/10",
            )}
          >
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-white/10 text-[10px] font-black">
              {player.name.slice(0, 1)}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-extrabold">
                {player.name}
                {player.isMe ? " (أنت)" : ""}
              </p>
              <p className="text-[9px] font-bold text-muted-foreground">
                {player.alive ? `${player.handCount} ورقة في إيده` : "خرج من اللعبة"}
              </p>
            </div>
            <ShakRevolver trigger={player.trigger} liveAt={player.liveAt} alive={player.alive} compact />
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-3xl border border-white/10 bg-emerald-950/30 p-5 text-center">
        {reveal ? (
          <div>
            <p className="text-[11px] font-extrabold text-muted-foreground">
              {reveal.challengerName} شك في ورق {reveal.playerName}
            </p>
            <div className="mt-3 flex justify-center gap-1.5">
              {reveal.cards.map((card) => (
                <ShakCard key={card} card={card} />
              ))}
            </div>
            <p className="mt-3 text-sm font-black">
              {reveal.truthful ? "الورق كان صح… الشك غلط" : "الورق كان كذب… الشك صح"}
            </p>
            <p className="mt-1 text-[11px] font-bold text-amber-200">
              {reveal.loserName} ضغط الزناد — {reveal.eliminated ? "طلعت المليانة! خرج من اللعبة" : "طلقة فاضية"}
            </p>
          </div>
        ) : lastPlay ? (
          <div>
            <p className="text-[11px] font-extrabold text-muted-foreground">
              {lastPlay.name} نزّل {lastPlay.count} {lastPlay.count === 1 ? "ورقة" : "ورق"} وقال إنهم {party.declaredRank}
            </p>
            <div className="mt-3 flex justify-center gap-1.5">
              {Array.from({ length: lastPlay.count }, (_, index) => (
                <ShakCard key={index} hidden />
              ))}
            </div>
            <p className="mt-3 text-[11px] font-bold text-muted-foreground">
              {party.turnUserId === me.userId ? "دورك: كمّل أو اشك" : `${turnPlayer?.name || "لاعب"} بيفكر…`}
            </p>
          </div>
        ) : (
          <p className="text-[11px] font-bold text-muted-foreground">الطرابيزة فاضية — ابدأ بنزول ورق.</p>
        )}
      </div>

      {me.alive ? (
        <div className="mt-4 rounded-3xl border border-white/10 bg-white/[0.03] p-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-extrabold">ورقك ({me.hand.length})</p>
            {state.canAct ? (
              <p className="text-[10px] font-extrabold text-primary">دورك — اختار من ورقة لـ٣</p>
            ) : (
              <p className="text-[10px] font-bold text-muted-foreground">استنى دورك</p>
            )}
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {me.hand.map((card) => (
              <ShakCard
                key={card}
                card={card}
                selected={selected.includes(card)}
                onClick={state.canAct ? () => toggle(card) : undefined}
              />
            ))}
            {!me.hand.length ? <p className="text-[11px] text-muted-foreground">مفيش ورق — هيوصلك في دورك.</p> : null}
          </div>

          {state.canAct ? (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <Button
                className="h-12 rounded-2xl font-extrabold"
                disabled={busy || !selected.length}
                onClick={() => run(play, { partyId, cards: selected })}
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                أنزل الورق ({selected.length})
              </Button>
              <Button
                variant="destructive"
                className="h-12 rounded-2xl font-extrabold"
                disabled={busy || !state.canChallenge}
                onClick={() => run(challenge, { partyId })}
              >
                <ShieldQuestion className="h-4 w-4" />
                أشك!
              </Button>
            </div>
          ) : null}

          {notice ? <p className="mt-2 text-center text-[11px] font-bold text-amber-200">{notice}</p> : null}
        </div>
      ) : (
        <div className="mt-4 rounded-3xl border border-rose-400/25 bg-rose-500/10 p-5 text-center">
          <Eye className="mx-auto h-5 w-5 text-rose-200" />
          <p className="mt-2 text-sm font-extrabold">أنت خارج اللعبة — بتتفرج بس</p>
          <p className="mt-1 text-[11px] text-muted-foreground">تقدر تكمّل مشاهدة لحد ما حد يكسب، أو تخرج.</p>
          <Button
            variant="outline"
            className="mt-3 h-10 rounded-2xl text-[11px] font-extrabold"
            onClick={async () => {
              await leave({ data: { partyId } }).catch(() => null);
              navigate({ to: "/party/shak" });
            }}
          >
            <LogOut className="h-3.5 w-3.5" />
            خروج
          </Button>
        </div>
      )}

      <div className="mt-4 rounded-3xl border border-white/10 bg-white/[0.02] p-4">
        <p className="text-[11px] font-extrabold text-foreground/70">قواعد أشك</p>
        <ul className="mt-2 space-y-1.5 text-[10px] leading-relaxed text-muted-foreground">
          <li>كل جولة اللعبة بتحدد النوع، وبتشوف ورقك قبل ما تبدأ.</li>
          <li>نزّل من ورقة لـ٣ ورقات وقل إنهم من النوع المطلوب — تقدر تكذب.</li>
          <li>اللي بعده يكمّل أو يشك. لو الورق طلع صح، الشاك هو اللي بيضغط الزناد.</li>
          <li>المسدس ٦ غرف: ٥ فاضي وواحدة مليانة — واللي تطلع فيه بيخرج.</li>
        </ul>
      </div>
    </main>
  );
}