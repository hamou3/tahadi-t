import { createFileRoute, redirect } from "@tanstack/react-router";
import AiEngineTab from "@/components/admin/AiEngineTab";
import ChallengesTab from "@/components/admin/ChallengesTab";
import RoomsTab from "@/components/admin/RoomsTab";
import StatsTab from "@/components/admin/StatsTab";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { claimOwner } from "@/lib/owner-fns";

export const Route = createFileRoute("/_authed/admin")({
  head: () => ({ meta: [{ title: "لوحة التحكم | تحدي التفاهم" }] }),
  // Server-checked: typing the URL directly sends anyone but the owner home.
  beforeLoad: async () => {
    const access = await claimOwner();
    if (!access?.isOwner) throw redirect({ to: "/" });
    return { ownerAccess: access };
  },
  component: AdminPage,
});

function AdminPage() {
  return (
    <main className="mx-auto max-w-4xl px-5 pb-24 pt-8">
      <h1 className="text-2xl font-black sm:text-3xl">لوحة التحكم</h1>
      <p className="mt-1 text-xs text-muted-foreground">إدارة الألغاز والغرف ومتابعة إحصائيات اللعب.</p>

      <Tabs defaultValue="challenges" className="mt-6">
        <TabsList className="grid w-full grid-cols-4 rounded-2xl bg-white/5 p-1">
          <TabsTrigger value="challenges" className="rounded-xl text-xs font-bold">
            التحديات
          </TabsTrigger>
          <TabsTrigger value="engine" className="rounded-xl text-xs font-bold">
            محرك الألغاز
          </TabsTrigger>
          <TabsTrigger value="rooms" className="rounded-xl text-xs font-bold">
            الغرف
          </TabsTrigger>
          <TabsTrigger value="stats" className="rounded-xl text-xs font-bold">
            الإحصائيات
          </TabsTrigger>
        </TabsList>
        <TabsContent value="challenges" className="mt-4">
          <ChallengesTab />
        </TabsContent>
        <TabsContent value="engine" className="mt-4">
          <AiEngineTab />
        </TabsContent>
        <TabsContent value="rooms" className="mt-4">
          <RoomsTab />
        </TabsContent>
        <TabsContent value="stats" className="mt-4">
          <StatsTab />
        </TabsContent>
      </Tabs>
    </main>
  );
}