import { createFileRoute } from "@tanstack/react-router";
import { getMySquad } from "@/lib/squad-fns";
import SquadPanel from "@/components/squad/SquadPanel";

export const Route = createFileRoute("/_authed/teams")({
  loader: () => getMySquad(),
  head: () => ({ meta: [{ title: "تيمي | تحدي التفاهم" }] }),
  component: TeamsPage,
});

function TeamsPage() {
  const data = Route.useLoaderData();

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-5 pb-24 pt-8">
      <div>
        <h1 className="text-2xl font-black sm:text-3xl">تيمي</h1>
        <p className="mt-1 text-xs font-semibold leading-relaxed text-muted-foreground">
          اربط لحد ٩ لاعبين معاك في تيم باسم ثابت، ويدخل أعضاء التيم الغرفة في نفس الفريق تلقائياً باسمهم.
        </p>
      </div>
      <SquadPanel squad={data?.squad ?? null} meUserId={data?.me ?? ""} />
    </div>
  );
}