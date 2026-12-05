import { Link, useNavigate } from "@tanstack/react-router";
import { Gamepad2, Home, LogOut, PenSquare, ShieldCheck, UserRound, Users } from "lucide-react";
import Brand from "@/components/Brand";
import { Image } from "@/components/ui/image";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";
import { useOwnerAccess } from "@/hooks/useOwnerAccess";
import { displayName } from "@/lib/user-name";

export default function AuthedHeader() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { isOwner } = useOwnerAccess();

  return (
    <header className="sticky top-0 z-40 border-b border-white/5 bg-background/80 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <Brand compact />
        <div className="flex items-center gap-2">
          {isOwner && (
            <Button asChild variant="ghost" size="sm" className="rounded-full">
              <Link to="/admin">
                <ShieldCheck className="h-4 w-4" />
                لوحة التحكم
              </Link>
            </Button>
          )}
          <Button asChild variant="ghost" size="icon" aria-label="ألعاب الحفلة">
            <Link to="/party">
              <Gamepad2 className="h-4 w-4" />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="icon" aria-label="تيمي">
            <Link to="/teams">
              <Users className="h-4 w-4" />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="icon" aria-label="صانع التحديات">
            <Link to="/studio">
              <PenSquare className="h-4 w-4" />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="icon" aria-label="الرئيسية">
            <Link to="/">
              <Home className="h-4 w-4" />
            </Link>
          </Button>
          <Button asChild variant="ghost" size="sm" className="h-10 gap-2 rounded-full px-1.5 sm:pl-2">
            <Link to="/profile" aria-label="ملفي الشخصي">
              <span className="grid h-8 w-8 shrink-0 place-items-center overflow-hidden rounded-full bg-primary/15 text-xs font-black text-primary ring-1 ring-white/10">
                {user?.avatar_url ? (
                  <Image src={user.avatar_url} alt="" className="h-full w-full" />
                ) : (
                  <UserRound className="h-4 w-4" />
                )}
              </span>
              <span className="hidden max-w-[8rem] truncate text-sm font-semibold text-foreground/80 sm:block">
                {displayName(user)}
              </span>
            </Link>
          </Button>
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
        </div>
      </div>
    </header>
  );
}