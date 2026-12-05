import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { claimOwner } from "@/lib/owner-fns";
import { useAuth } from "@/lib/AuthContext";

/**
 * Resolves whether the signed-in visitor is the site owner. The server call is
 * idempotent and runs once per session: it claims the app for the first account
 * only, and refreshes the cached session if that account just gained the admin
 * role, so the owner's dashboard link appears without a reload.
 */
export function useOwnerAccess() {
  const { user, refresh } = useAuth();
  const claim = useServerFn(claimOwner);

  const { data } = useQuery({
    queryKey: ["owner-access", user?.id],
    enabled: !!user?.id,
    staleTime: Infinity,
    retry: false,
    queryFn: () => claim(),
  });

  const isOwner = !!data?.isOwner;

  useEffect(() => {
    if (isOwner && user && user.role !== "admin") refresh();
  }, [isOwner, user, refresh]);

  return { isOwner };
}