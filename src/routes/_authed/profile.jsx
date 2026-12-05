import { createFileRoute } from "@tanstack/react-router";
import LevelCard from "@/components/profile/LevelCard";
import StatsGrid from "@/components/profile/StatsGrid";
import AchievementGrid from "@/components/profile/AchievementGrid";
import MatchHistory from "@/components/profile/MatchHistory";
import ProfileForm from "@/components/profile/ProfileForm";
import { getMyProfile } from "@/lib/profile-fns";
import { useAuth } from "@/lib/AuthContext";

export const Route = createFileRoute("/_authed/profile")({
  loader: () => getMyProfile(),
  head: () => ({ meta: [{ title: "ملفي الشخصي | تحدي التفاهم" }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const data = Route.useLoaderData();
  const { user } = useAuth();
  const profile = data?.profile ?? null;

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-5 pb-24 pt-8">
      <div>
        <h1 className="text-2xl font-black sm:text-3xl">ملفي الشخصي</h1>
        <p className="mt-1 text-xs font-semibold text-muted-foreground">
          مستواك وخبرتك وإنجازاتك وسجل مبارياتك. غيّر اسمك أو صورتك في أي وقت.
        </p>
      </div>

      <LevelCard user={user} profile={profile} progress={data?.progress} />
      <StatsGrid profile={profile} />
      <AchievementGrid earned={profile?.achievements || []} />
      <MatchHistory rows={data?.history || []} />

      <ProfileForm />
    </div>
  );
}