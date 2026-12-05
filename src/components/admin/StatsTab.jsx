import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

function StatCard({ label, value, hint }) {
  return (
    <div className="surface rounded-2xl p-4">
      <p className="text-[11px] font-bold text-muted-foreground">{label}</p>
      <p className="mt-1.5 text-2xl font-black text-foreground">{value}</p>
      {hint && <p className="mt-0.5 text-[10px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export default function StatsTab() {
  const [stats, setStats] = useState(null);

  useEffect(() => {
    let active = true;
    async function load() {
      const [challenges, activeChallenges, rooms, finished, submissions, correct, players] = await Promise.all([
        base44.entities.Challenge.count({}),
        base44.entities.Challenge.count({ is_active: true }),
        base44.entities.Room.count({}),
        base44.entities.Room.count({ status: "finished" }),
        base44.entities.Submission.count({}),
        base44.entities.Submission.count({ is_correct: true }),
        base44.entities.RoomPlayer.count({}),
      ]);
      if (!active) return;
      setStats({
        challenges,
        activeChallenges,
        rooms,
        finished,
        submissions,
        correct,
        players,
        rate: submissions ? Math.round((correct / submissions) * 100) : 0,
      });
    }
    load().catch(() => setStats(null));
    return () => {
      active = false;
    };
  }, []);

  if (!stats) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-24 animate-pulse rounded-2xl bg-white/5" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="إجمالي التحديات" value={stats.challenges} hint={`${stats.activeChallenges} متاح`} />
        <StatCard label="الغرف المنشأة" value={stats.rooms} hint={`${stats.finished} مباراة مكتملة`} />
        <StatCard label="إجابات مُرسلة" value={stats.submissions} hint={`${stats.correct} صحيحة`} />
        <StatCard label="نسبة الإجابات الصحيحة" value={`${stats.rate}%`} hint={`${stats.players} مشاركة لاعب`} />
      </div>
      <div className="surface rounded-2xl p-5 text-xs leading-relaxed text-muted-foreground">
        تُحسب الإحصائيات من البيانات الفعلية للغرف والجولات والإجابات المسجّلة، وتُحدَّث عند إعادة تحميل الصفحة.
      </div>
    </div>
  );
}