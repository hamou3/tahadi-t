import { Outlet, createFileRoute } from "@tanstack/react-router";
import SiteHeader from "@/components/SiteHeader";

export const Route = createFileRoute("/_site")({
  component: SiteLayout,
});

function SiteLayout() {
  return (
    <div className="relative min-h-screen overflow-x-hidden">
      <div className="pointer-events-none fixed inset-0 -z-10 grid-lines opacity-60" />
      <SiteHeader />
      <Outlet />
      <footer className="border-t border-white/5 py-10">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-5 text-center text-sm text-muted-foreground">
          <p className="font-semibold text-foreground/80">تحدي التفاهم</p>
          <p>لعبة جماعية للتواصل والتعاون. اجمعوا فريقكم وابدأوا التحدي.</p>
          <p className="text-xs text-muted-foreground/70">جميع الحقوق محفوظة</p>
        </div>
      </footer>
    </div>
  );
}