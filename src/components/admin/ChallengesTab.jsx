import { useEffect, useMemo, useState } from "react";
import { Pencil, Plus } from "lucide-react";
import { base44 } from "@/api/base44Client";
import AdminChallengeDialog from "@/components/admin/AdminChallengeDialog";
import { challengeLabel, difficultyLabel } from "@/components/game/labels";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function ChallengesTab() {
  const [challenges, setChallenges] = useState([]);
  const [solutions, setSolutions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const [list, sols] = await Promise.all([
        base44.entities.Challenge.list(),
        base44.entities.ChallengeSolution.list(),
      ]);
      setChallenges(Array.isArray(list) ? list : list.items || []);
      setSolutions(Array.isArray(sols) ? sols : sols.items || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const byChallenge = useMemo(() => {
    const map = new Map();
    for (const solution of solutions) map.set(solution.challenge_id, solution);
    return map;
  }, [solutions]);

  function openNew() {
    setSelected(null);
    setOpen(true);
  }

  function openEdit(challenge) {
    setSelected(challenge);
    setOpen(true);
  }

  async function setReview(challenge, status) {
    await base44.entities.Challenge.update(challenge.id, { review_status: status });
    await load();
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">{challenges.length} تحدياً في المكتبة</p>
        <Button onClick={openNew} className="rounded-xl font-extrabold">
          <Plus className="h-4 w-4" />
          تحدٍ جديد
        </Button>
      </div>

      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-20 animate-pulse rounded-2xl bg-white/5" />
          ))}
        </div>
      ) : challenges.length === 0 ? (
        <div className="surface rounded-3xl p-10 text-center text-sm text-muted-foreground">
          لا توجد تحديات بعد. أضف أول تحدٍ لتبدأ المباريات.
        </div>
      ) : (
        <ul className="space-y-2">
          {challenges.map((challenge) => {
            const solution = byChallenge.get(challenge.id);
            return (
              <li key={challenge.id} className="surface flex items-start gap-3 rounded-2xl p-4">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-extrabold">{challenge.title}</p>
                    <Badge variant="secondary" className="rounded-full text-[10px] font-bold">
                      {challengeLabel(challenge.type)}
                    </Badge>
                    <Badge variant="outline" className="rounded-full border-primary/30 text-[10px] text-primary/90">
                      {difficultyLabel(challenge.difficulty)}
                    </Badge>
                    {challenge.source === "ai" && (
                      <Badge variant="outline" className="rounded-full border-purple-400/30 text-[10px] text-purple-300">
                        المحرك
                      </Badge>
                    )}
                    {challenge.source === "player" && (
                      <Badge variant="outline" className="rounded-full border-sky-400/30 text-[10px] text-sky-300">
                        من {challenge.author_name || "لاعب"}
                      </Badge>
                    )}
                    {(challenge.review_status || "approved") !== "approved" && (
                      <Badge
                        variant="outline"
                        className={
                          challenge.review_status === "rejected"
                            ? "rounded-full border-rose-400/30 text-[10px] text-rose-300"
                            : "rounded-full border-amber-400/30 text-[10px] text-amber-300"
                        }
                      >
                        {challenge.review_status === "rejected" ? "مرفوض" : "قيد المراجعة"}
                      </Badge>
                    )}
                    <Badge
                      variant="outline"
                      className={
                        challenge.is_active === false
                          ? "rounded-full border-white/15 text-[10px] text-muted-foreground"
                          : "rounded-full border-emerald-400/30 text-[10px] text-emerald-300"
                      }
                    >
                      {challenge.is_active === false ? "متوقف" : "متاح"}
                    </Badge>
                  </div>
                  <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-muted-foreground">{challenge.prompt}</p>
                  <p className="mt-1.5 text-[10px] text-muted-foreground">
                    {challenge.players_max || 3} لاعبين · {challenge.duration_sec || 90} ثانية · الإجابة:{" "}
                    <span className="font-bold text-foreground/70">{solution?.answer || "—"}</span>
                  </p>
                  {challenge.review_status === "pending" && (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <Button size="sm" className="h-7 rounded-lg px-3 text-[11px] font-bold" onClick={() => setReview(challenge, "approved")}>
                        اعتماد للعب
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 rounded-lg px-3 text-[11px] font-bold text-rose-300"
                        onClick={() => setReview(challenge, "rejected")}
                      >
                        رفض
                      </Button>
                    </div>
                  )}
                </div>
                <Button variant="ghost" size="icon" onClick={() => openEdit(challenge)} aria-label="تعديل">
                  <Pencil className="h-4 w-4" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      <AdminChallengeDialog
        open={open}
        onOpenChange={setOpen}
        challenge={selected}
        solution={selected ? byChallenge.get(selected.id) : null}
        onSaved={load}
        onDeleted={load}
      />
    </div>
  );
}