import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Bot, Loader2, LogOut, Play, Plus, Trash2 } from "lucide-react";
import { addShakBots, leaveShak, removeShakBots, startShak } from "@/lib/shak-fns";
import PartyCode from "@/components/party/PartyCode";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** ردهة «أشك»: كل اللاعبين في قائمة واحدة (لعبة فردية) بحد أقصى ٤. */
export default function ShakLobby({ state, partyId, onRefresh }) {
  const { party, me, players } = state;
  const navigate = useNavigate();
  const bots = useServerFn(addShakBots);
  const clearBots = useServerFn(removeShakBots);
  const start = useServerFn(startShak);
  const leave = useServerFn(leaveShak);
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

  async function leaveNow() {
    await leave({ data: { partyId } }).catch(() => null);
    navigate({ to: "/party/shak" });
  }

  const canStart = players.length >= 2;

  return (
    <main className="mx-auto max-w-2xl px-4 pb-24 pt-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">أشك</h1>
          <p className="mt-1 text-[11px] font-bold text-muted-foreground">
            كوتشينة وشك — كل لاعب لوحده على جهازه، من ٢ لـ٤ لاعبين.
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="shrink-0 rounded-full text-[11px] font-bold text-muted-foreground"
          onClick={leaveNow}
        >
          <LogOut className="h-4 w-4" />
          مغادرة
        </Button>
      </div>

      <div className="mt-4">
        <PartyCode code={party.code} />
      </div>

      <div className="mt-4 rounded-3xl border border-white/10 bg-white/[0.02] p-4">
        <div className="flex items-center justify-between">
          <p className="text-sm font-extrabold">اللاعبين</p>
          <span className="rounded-full bg-black/25 px-2 py-0.5 text-[10px] font-extrabold">
            {players.length}/4
          </span>
        </div>
        <div className="mt-3 space-y-1.5">
          {players.map((player) => (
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
            </div>
          ))}
          {players.length < 2 ? (
            <p className="rounded-xl border border-dashed border-white/10 px-2.5 py-4 text-center text-[10px] text-muted-foreground">
              محتاجين لاعب تاني على الأقل — ابعت الكود أو ضيف منافس افتراضي.
            </p>
          ) : null}
        </div>
      </div>

      {me.isHost ? (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              className="rounded-full text-[11px] font-extrabold"
              disabled={busy || players.length >= 4}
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
            className={cn("h-14 w-full rounded-2xl text-base font-extrabold", canStart && "glow-primary")}
            disabled={busy || !canStart}
            onClick={() => run(start, { partyId })}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
            ابدأ اللعب
          </Button>
          {!canStart ? (
            <p className="text-center text-[11px] font-bold text-amber-200">محتاجين لاعبين على الأقل.</p>
          ) : null}
        </div>
      ) : (
        <p className="mt-4 rounded-3xl border border-white/10 bg-white/[0.02] p-5 text-center text-sm font-extrabold">
          استنى المضيف يبدأ اللعبة
        </p>
      )}

      {notice ? <p className="mt-3 text-center text-[11px] font-bold text-rose-300">{notice}</p> : null}
    </main>
  );
}