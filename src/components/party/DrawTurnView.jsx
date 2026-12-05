import { useCallback, useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Loader2, Send } from "lucide-react";
import {
  judgePartyGuess,
  nextPartyTurn,
  pickDrawWord,
  savePartyDrawing,
  submitPartyGuess,
} from "@/lib/party-fns";
import DrawBoard from "@/components/party/DrawBoard";
import PartyScoreBar from "@/components/party/PartyScoreBar";
import GuessFeed from "@/components/party/GuessFeed";
import JudgePanel from "@/components/party/JudgePanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function DrawTurnView({ state, partyId, offsetMs, onRefresh }) {
  const { party, turn } = state;
  const pick = useServerFn(pickDrawWord);
  const save = useServerFn(savePartyDrawing);
  const submit = useServerFn(submitPartyGuess);
  const judge = useServerFn(judgePartyGuess);
  const next = useServerFn(nextPartyTurn);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
  const [notice, setNotice] = useState("");

  const remote = useMemo(() => {
    if (!turn.drawing) return [];
    try {
      const parsed = JSON.parse(turn.drawing);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }, [turn.drawing]);

  const [strokes, setStrokes] = useState(remote);
  useEffect(() => {
    if (!turn.isDrawer) setStrokes(remote);
  }, [remote, turn.isDrawer]);

  const commit = useCallback(
    (nextStrokes) => {
      setStrokes(nextStrokes);
      save({ data: { partyId, drawing: JSON.stringify(nextStrokes) } }).catch(() => null);
    },
    [partyId, save],
  );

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

  async function sendGuess(event) {
    event.preventDefault();
    const value = text.trim();
    if (!value || busy) return;
    setText("");
    setBusy(true);
    setNotice("");
    try {
      const result = await submit({ data: { partyId, text: value } });
      if (!result?.ok) setNotice(result?.error || "تعذّر إرسال التخمين.");
      else if (result.correct) setNotice(`إجابة صح! +${result.points} نقطة`);
      await onRefresh();
    } catch {
      setNotice("تعذّر الاتصال بالخادم. حاول تاني.");
    } finally {
      setBusy(false);
    }
  }

  const drawingTeam = turn.phase === "steal" ? turn.stealTeam : turn.team;
  const teamName = party.teamNames[drawingTeam] || "";
  const reveal = turn.phase === "reveal";

  return (
    <main className="mx-auto max-w-5xl px-4 pb-24 pt-6">
      <PartyScoreBar party={party} turn={turn} offsetMs={offsetMs} onExpire={onRefresh} />

      {turn.phase === "pick" ? (
        <div className="mt-6">
          {turn.canPick ? (
            <div className="surface rounded-3xl p-6 text-center">
              <p className="text-[11px] font-bold text-muted-foreground">اختار كلمة ترسمها لفريقك</p>
              <div className="mt-4 grid gap-2 sm:grid-cols-3">
                {turn.wordOptions.map((word) => (
                  <button
                    key={word}
                    type="button"
                    disabled={busy}
                    onClick={() => run(pick, { partyId, word })}
                    className="rounded-2xl border border-white/10 bg-white/[0.04] px-4 py-5 text-base font-black transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:bg-primary/10"
                  >
                    {word}
                  </button>
                ))}
              </div>
              <p className="mt-4 text-[11px] text-muted-foreground">
                عندك {20} ثانية للاختيار، وبعدها النظام هيختار عشوائياً.
              </p>
            </div>
          ) : (
            <div className="surface rounded-3xl p-10 text-center">
              <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" />
              <p className="mt-4 text-base font-extrabold">{turn.drawerName} بيختار كلمة…</p>
              <p className="mt-1 text-[11px] text-muted-foreground">جهّزوا أصابعكم للتخمين.</p>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-5 grid gap-4 lg:grid-cols-[1.55fr_1fr]">
          <div>
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-extrabold text-foreground/80">
                {turn.phase === "steal"
                  ? `وقت السرقة! ${teamName} يخمّن`
                  : `${turn.drawerName} بيرسم لـ${party.teamNames[turn.team]}`}
              </p>
              {turn.wordLength ? (
                <span className="rounded-full bg-white/5 px-2.5 py-1 text-[10px] font-bold text-muted-foreground">
                  الكلمة {turn.wordLength} حروف
                </span>
              ) : null}
            </div>
            <DrawBoard
              strokes={turn.isDrawer ? strokes : remote}
              canDraw={turn.canDraw}
              onCommit={commit}
            />
            {turn.canDraw ? (
              <p className="mt-2 text-[11px] font-bold text-primary">
                الكلمة بتاعتك: <span className="text-foreground">{turn.word}</span> — ممنوع تكتب حروف!
              </p>
            ) : null}
          </div>

          <div className="space-y-3">
            {reveal ? (
              <div className="surface rounded-3xl p-5 text-center">
                <p className="text-[11px] font-bold text-muted-foreground">الكلمة كانت</p>
                <p className="mt-1 text-3xl font-black text-gradient">{turn.word || "—"}</p>
                <p className="mt-3 text-sm font-extrabold">
                  {turn.winnerTeam
                    ? `${party.teamNames[turn.winnerTeam]} خدوا +${turn.points} نقطة`
                    : "محدش عرفها المرة دي"}
                </p>
                {turn.answeredByName ? (
                  <p className="mt-1 text-[11px] text-muted-foreground">الإجابة الصح من {turn.answeredByName}</p>
                ) : null}
                {state.me.isHost ? (
                  <Button
                    className="mt-4 w-full rounded-2xl font-extrabold"
                    disabled={busy}
                    onClick={() => run(next, { partyId })}
                  >
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                    الدور التالي
                  </Button>
                ) : (
                  <p className="mt-4 text-[11px] text-muted-foreground">المضيف بينقل للدور التالي…</p>
                )}
              </div>
            ) : (
              <div className="surface rounded-3xl p-4">
                {turn.canGuess ? (
                  <form onSubmit={sendGuess} className="flex items-center gap-2">
                    <Input
                      value={text}
                      onChange={(event) => setText(event.target.value.slice(0, 40))}
                      placeholder="اكتب تخمينك…"
                      className="h-11 rounded-2xl border-white/10 bg-black/30 text-sm font-bold"
                      autoFocus
                    />
                    <Button
                      type="submit"
                      size="icon"
                      className="h-11 w-11 shrink-0 rounded-2xl"
                      disabled={busy || !text.trim()}
                      aria-label="إرسال التخمين"
                    >
                      <Send className="h-4 w-4" />
                    </Button>
                  </form>
                ) : (
                  <p className="text-[11px] font-bold text-muted-foreground">
                    {turn.isDrawer ? "فريقك بيخمّن… استمر في الرسم." : "استنى دور فريقك."}
                  </p>
                )}
                <div className="mt-3">
                  <GuessFeed guesses={turn.guesses} reveal={reveal} />
                </div>
                {notice ? <p className="mt-2 text-[11px] font-bold text-amber-200">{notice}</p> : null}
                {turn.canJudge && turn.guesses.length ? (
                  <JudgePanel
                    guesses={turn.guesses}
                    busy={busy}
                    onJudge={(guessId, correct) => run(judge, { partyId, guessId, correct })}
                  />
                ) : null}
              </div>
            )}

            <div className="rounded-3xl border border-white/10 bg-white/[0.02] p-4">
              <p className="text-[11px] font-extrabold text-foreground/70">إزاي الدور بيمشي</p>
              <ul className="mt-2 space-y-1.5 text-[10px] leading-relaxed text-muted-foreground">
                <li>٣٠ ثانية رسم، وفريق الرسّام يخمّن في نفس الوقت.</li>
                <li>لو الوقت خلص من غير إجابة، الفريق التاني ياخد ١٠ ثواني سرقة.</li>
                <li>المضيف يقدر يعتمد أي إجابة صح لو النظام ما التقطهاش.</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}