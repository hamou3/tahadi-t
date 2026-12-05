import { createFileRoute } from "@tanstack/react-router";
import TopTeams from "@/components/home/TopTeams";
import { getLeaderboard } from "@/lib/game-fns";

export const Route = createFileRoute("/_site/leaderboard")({
  loader: () => getLeaderboard({ data: { limit: 15 } }).catch(() => []),
  head: () => ({
    meta: [
      { title: "أفضل النتائج | تحدي التفاهم" },
      { name: "description", content: "أسرع الفرق وأعلى النتائج في لعبة تحدي التفاهم." },
    ],
  }),
  component: LeaderboardPage,
});

function LeaderboardPage() {
  const teams = Route.useLoaderData() ?? [];

  return (
    <main className="relative">
      <div className="aurora" aria-hidden="true" />
      <div className="relative mx-auto max-w-3xl px-5 pb-20 pt-12">
        <h1 className="text-4xl font-black sm:text-5xl">
          أفضل <span className="text-gradient">النتائج</span>
        </h1>
        <p className="mt-4 text-base text-muted-foreground">
          الفرق التي أنهت المباراة بأقل وقت إجمالي وأعلى عدد إجابات صحيحة.
        </p>
        <div className="mt-8">
          <TopTeams rows={teams} title="لوحة الصدارة" />
        </div>
      </div>
    </main>
  );
}