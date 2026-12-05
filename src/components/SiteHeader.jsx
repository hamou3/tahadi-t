import { Link, useNavigate } from "@tanstack/react-router";
import { LogIn, LogOut, UserRound } from "lucide-react";
import Brand from "@/components/Brand";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";
import { displayName } from "@/lib/user-name";

export default function SiteHeader() {
  const { user, isAuthenticated, isLoadingAuth, logout } = useAuth();
  const navigate = useNavigate();

  const nav = [
    { to: "/", label: "الرئيسية" },
    { to: "/how-to-play", label: "طريقة اللعب" },
    { to: "/leaderboard", label: "أفضل النتائج" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-background/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Brand />
        <nav className="hidden items-center gap-1 md:flex">
          {nav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              activeOptions={{ exact: item.to === "/" }}
              className="rounded-full px-4 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:bg-white/5 hover:text-foreground"
              activeProps={{ className: "bg-white/10 text-foreground" }}
            >
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          {isLoadingAuth ? (
            <div className="h-9 w-24 animate-pulse rounded-full bg-white/5" />
          ) : isAuthenticated ? (
            <>
              <Link
                to="/create"
                className="hidden items-center gap-2 rounded-full border border-white/10 px-3 py-1.5 text-sm font-semibold text-foreground/90 transition hover:bg-white/5 sm:flex"
              >
                <UserRound className="h-4 w-4 text-primary" />
                <span className="max-w-[9rem] truncate">{displayName(user)}</span>
              </Link>
              <Button
                variant="ghost"
                size="icon"
                aria-label="تسجيل الخروج"
                onClick={async () => {
                  await logout();
                  navigate({ to: "/" });
                }}
              >
                <LogOut className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <Button asChild size="sm" className="rounded-full px-5">
              <Link to="/login">
                <LogIn className="ms-1 h-4 w-4" />
                تسجيل الدخول
              </Link>
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}