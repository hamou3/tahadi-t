import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { base44 } from "@/api/base44Client";
import GenerateForm from "@/components/admin/GenerateForm";
import GeneratedChallengeCard from "@/components/admin/GeneratedChallengeCard";
import { approveChallenge, generateChallenges, regenerateChallenge, rejectChallenge } from "@/lib/challenge-ai-fns";

export default function AiEngineTab() {
  const [challenges, setChallenges] = useState([]);
  const [solutions, setSolutions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  const generate = useServerFn(generateChallenges);
  const approve = useServerFn(approveChallenge);
  const reject = useServerFn(rejectChallenge);
  const regenerate = useServerFn(regenerateChallenge);

  async function load() {
    setLoading(true);
    try {
      const [list, sols] = await Promise.all([
        base44.entities.Challenge.list("-created_date"),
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

  const aiChallenges = challenges.filter((challenge) => challenge.source === "ai");
  const pending = aiChallenges.filter((challenge) => (challenge.review_status || "pending") === "pending");
  const approved = aiChallenges.filter((challenge) => challenge.review_status === "approved");
  const rejected = aiChallenges.filter((challenge) => challenge.review_status === "rejected");

  // لغز واحد في كل طلب حتى لا يطول انتظار التوليد عند طلب عدة ألغاز.
  async function handleGenerate(payload) {
    setBusy("generate");
    setError("");
    let created = 0;
    try {
      for (let index = 0; index < payload.count; index += 1) {
        const result = await generate({ data: { ...payload, count: 1 } });
        if (!result.ok) {
          setError(result.error || "تعذّر توليد لغز صالح الآن.");
          break;
        }
        created += result.created.length;
        if (result.failures?.length) {
          setError("رفض المدقق بعض المحاولات لعدم استيفاء شروط الصحة، وأُعيدت المحاولة.");
        }
      }
      if (created) {
        toast(`تم توليد ${created} لغز`, { description: "راجع اللغز ثم اقبله ليُستخدم في المباريات." });
        await load();
      }
    } catch (err) {
      setError(err.message || "تعذّر الاتصال بمحرك التوليد.");
    } finally {
      setBusy("");
    }
  }

  async function run(id, fn, tag, successMessage) {
    setBusy(`${tag}:${id}`);
    setError("");
    try {
      const result = await fn({ data: { id } });
      if (!result.ok) {
        setError(result.error || "تعذّر تنفيذ العملية.");
        return;
      }
      if (successMessage) toast(successMessage);
      await load();
    } catch (err) {
      setError(err.message || "تعذّر تنفيذ العملية.");
    } finally {
      setBusy("");
    }
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        {[
          { label: "بانتظار المراجعة", value: pending.length },
          { label: "مقبولة للعب", value: approved.length },
          { label: "مرفوضة", value: rejected.length },
        ].map((stat) => (
          <div key={stat.label} className="surface rounded-2xl px-3 py-2.5 text-center">
            <p className="text-lg font-black">{stat.value}</p>
            <p className="text-[10px] font-bold text-muted-foreground">{stat.label}</p>
          </div>
        ))}
      </div>

      <GenerateForm busy={busy === "generate"} onGenerate={handleGenerate} />

      {error && (
        <p className="rounded-2xl border border-amber-400/30 bg-amber-400/10 px-4 py-3 text-xs font-semibold text-amber-200">
          {error}
        </p>
      )}

      {loading ? (
        <div className="space-y-2">
          {[0, 1].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl bg-white/5" />
          ))}
        </div>
      ) : (
        <>
          <section className="space-y-2">
            <h2 className="text-sm font-extrabold">بانتظار المراجعة ({pending.length})</h2>
            {pending.length === 0 ? (
              <p className="surface rounded-2xl p-5 text-center text-[11px] text-muted-foreground">
                لا توجد ألغاز جديدة بانتظار المراجعة. ولّد لغزاً ليظهر هنا.
              </p>
            ) : (
              <ul className="space-y-2">
                {pending.map((challenge) => (
                  <GeneratedChallengeCard
                    key={challenge.id}
                    challenge={challenge}
                    solution={byChallenge.get(challenge.id)}
                    busy={busy}
                    showActions
                    onApprove={(id) => run(id, approve, "approve", "تم قبول اللغز وأصبح متاحاً في المباريات.")}
                    onReject={(id) => run(id, reject, "reject", "تم رفض اللغز.")}
                    onRegenerate={(id) => run(id, regenerate, "regenerate", "تم توليد لغز بديل.")}
                  />
                ))}
              </ul>
            )}
          </section>

          {approved.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-sm font-extrabold">مكتبة المحرك المعتمدة ({approved.length})</h2>
              <ul className="space-y-2">
                {approved.map((challenge) => (
                  <GeneratedChallengeCard
                    key={challenge.id}
                    challenge={challenge}
                    solution={byChallenge.get(challenge.id)}
                    busy={busy}
                    showActions
                    canApprove={false}
                    onApprove={(id) => run(id, approve, "approve", "اللغز معتمد بالفعل.")}
                    onReject={(id) => run(id, reject, "reject", "تم سحب اللغز من المكتبة.")}
                    onRegenerate={(id) => run(id, regenerate, "regenerate", "تم توليد لغز بديل.")}
                  />
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      <p className="text-[10px] leading-relaxed text-muted-foreground">
        المحرك يعمل على الخادم فقط: يُحفظ اللغز وإجابته في قاعدة البيانات، ولا تُرسل الإجابة إلى شاشات اللاعبين قبل
        انتهاء الجولة. التوليد يستخدم ذكاء اصطناعي مدمجاً في المنصة ويُستهلك من رصيد التكاملات، ولا يحتاج مفتاح API
        خاصاً.
      </p>
    </div>
  );
}