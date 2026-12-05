import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Ban, Loader2, Send, Sparkles } from "lucide-react";
import { judgePartyGuess, nextPartyTurn, pickTabooWord, submitPartyGuess } from "@/lib/party-fns";
import PartyScoreBar from "@/components/party/PartyScoreBar";
import GuessFeed from "@/components/party/GuessFeed";
import JudgePanel from "@/components/party/JudgePanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export default function TabooTurnView({ state, partyId, offsetMs, onRefresh }) {
  const { party, turn, me } = state;
  const pick = useServerFn(pickTabooWord);
  const submit = useServerFn(submitPartyGuess);
  const judge = useServerFn(judgePartyGuess);
  const next = useServerFn(nextPartyTurn);
  const [busy, setBusy] = useState(false);
  const [text, setText] = useState("");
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

  const reveal = turn.phase === "reveal";
  const guessingTeam = turn.phase === "steal" ? turn.stealTeam : turn.team;

  return (
    <main className="mx-auto max-w-5xl px-4 pb-24 pt-6">
      <PartyScoreBar party={party} turn={turn} offsetMs={offsetMs} onExpire={onRefresh} />

      {turn.phase === "pick" ? (
        <div className="mt-6">
          {turn.canPick ? (
            <div className="surface rounded-3xl p-6">
              <p className="text-center text-[11px] font-bold text-muted-foreground">
                اختار كلمة تشرحها لفريقك — وخد بالك من الكلمات الممنوعة
              </p>
              <div className="mt-4 grid gap-2 sm:grid-cols-3">
                {turn.tabooOptions.map((card) => (
                  <button
                    key={card.word}
                    type="button"
                    disabled={busy}
                    onClick={() => run(pick, { partyId, word: card.word })}
                    className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 text-start transition-all hover:-translate-y-0.5 hover:border-primary/50 hover:bg-primary/10"
                  >
                    <span className="text-base font-black">{card.word}</span>
                    <span className="mt-2 flex flex-wrap gap-1">
                      {card.banned.map((word) => (
                        <span
                          key={word}
                          className="rounded-full bg-rose-400/15 px-2 py-0.5 text-[9px] font-bold text-rose-200"
                        >
                          {word}
                        </span>
                      ))}
                    </span>
                  </button>
                ))}
              </div>
              <p className="mt-4 text-center text-[11px] text-muted-foreground">
                عندك ٢٠ ثانية للاختيار، وبعدها النظام هيختار عشوائياً.
              </p>
            </div>
          ) : (
            <div className="surface rounded-3xl p-10 text-center">
              <Loader2 className="mx-auto h-7 w-7 animate-spin text-primary" />
              <p className="mt-4 text-base font-extrabold">{turn.drawerName} بيختار كلمة…</p>
              <p className="mt-1 text-[11px] text-muted-foreground">جهّزوا ودانكم للشرح.</p>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-5 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
          <div className="surface rounded-3xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-2.5 py-1 text-[10px] font-extrabold text-amber-200">
                <Ban className="h-3 w-3" />
                ممنوع تقولها
              </span>
              <span className="rounded-full bg-white/5 px-2.5 py-1 text-[10px] font-bold text-muted-foreground">
                {turn.phase === "steal" ? "وقت السرقة" : `الشارح: ${turn.drawerName}`}
              </span>
            </div>

            {turn.isDrawer ? (
              <>
                <p className="mt-5 text-[11px] font-bold text-muted-foreground">الكلمة اللي تشرحها</p>
                <p className="mt-1 text-4xl font-black text-gradient">{turn.word}</p>
                <p className="mt-5 flex items-center gap-1.5 text-[11px] font-extrabold text-rose-200">
                  <Ban className="h-3.5 w-3.5" />
                  ممنوع تنطق أي كلمة من دول
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {turn.bannedWords.map((word) => (
                    <span
                      key={word}
                      className="rounded-full border border-rose-400/30 bg-rose-400/10 px-2.5 py-1 text-[11px] font-extrabold text-rose-200"
                    >
                      {word}
                    </span>
                  ))}
                </div>
                <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
                  اشرح بالكلام العادي، من غير إشارات ولا حروف ولا أي جزء من الكلمات الممنوعة.
                </p>
              </>
            ) : (
              <>
                <p className="mt-5 text-[11px] font-bold text-muted-foreground">
                  {reveal ? "الكلمة كانت" : `فريق ${party.teamNames[guessingTeam] || ""} بيخمّن`}
                </p>
                <p className="mt-1 text-3xl font-black">
                  {reveal ? turn.word || "—" : `كلمة من ${turn.wordLength} حروف`}
                </p>
                <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
                  {reveal
                    ? "شوفوا مين عرفها في الوقت المناسب."
                    : "اكتب تخمينك في الخانة على الجنب — أول إجابة صح بتقفل الدور."}
                </p>
              </>
            )}
          </div>

          <div className="space-y-3">
            {reveal ? (
              <div className="surface rounded-3xl p-5 text-center">
                <Sparkles className="mx-auto h-5 w-5 text-primary" />
                <p className="mt-2 text-sm font-extrabold">
                  {turn.winnerTeam
                    ? `${party.teamNames[turn.winnerTeam]} خدوا +${turn.points} نقطة`
                    : "محدش عرف الكلمة المرة دي"}
                </p>
                {turn.answeredByName ? (
                  <p className="mt-1 text-[11px] text-muted-foreground">الإجابة الصح من {turn.answeredByName}</p>
                ) : null}
                {me.isHost ? (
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
                    {turn.isDrawer
                      ? "فريقك بيخمّن… كمّل شرح."
                      : turn.phase === "steal"
                        ? "دور فريقك في السرقة! استعد."
                        : "استنى دور فريقك."}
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
              <p className="text-[11px] font-extrabold text-foreground/70">قواعد الكلمة</p>
              <ul className="mt-2 space-y-1.5 text-[10px] leading-relaxed text-muted-foreground">
                <li>٤٥ ثانية شرح، وممنوع أي كلمة من الكلمات الحمراء.</li>
                <li>لو الوقت خلص من غير إجابة، الفريق التاني ياخد ١٠ ثواني سرقة.</li>
                <li>الإجابة الصح من فريقك = ١٠ نقاط، والسرقة = ٦ نقاط.</li>
              </ul>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}