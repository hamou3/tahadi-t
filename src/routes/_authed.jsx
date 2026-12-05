import { Outlet, createFileRoute } from "@tanstack/react-router";
import { AuthGateError, requireSignedIn } from "@/components/auth/AuthGate";
import AuthedHeader from "@/components/AuthedHeader";
import PresenceHeartbeat from "@/components/squad/PresenceHeartbeat";

export const Route = createFileRoute("/_authed")({
  ssr: false,
  beforeLoad: requireSignedIn,
  errorComponent: AuthGateError,
  component: AuthedLayout,
});

function AuthedLayout() {
  return (
    <div className="relative min-h-screen">
      <div className="pointer-events-none fixed inset-0 -z-10 grid-lines opacity-40" />
      <AuthedHeader />
      <PresenceHeartbeat />
      <Outlet />
    </div>
  );
}