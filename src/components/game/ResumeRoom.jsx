import { useEffect, useRef } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useNavigate } from "@tanstack/react-router";
import { findActiveRoom } from "@/lib/game-fns";

/**
 * إرجاع اللاعب إلى غرفته الشغالة عند فتح الموقع من جديد،
 * سواء خرج بالخطأ من التطبيق أو انقطع اتصاله في منتصف المباراة.
 */
export default function ResumeRoom() {
  const find = useServerFn(findActiveRoom);
  const navigate = useNavigate();
  const done = useRef(false);

  useEffect(() => {
    if (done.current) return;
    done.current = true;
    find({ data: {} })
      .then((result) => {
        if (!result?.roomId) return;
        if (window.location.pathname.startsWith(`/room/${result.roomId}`)) return;
        navigate({ to: "/room/$roomId", params: { roomId: result.roomId }, replace: true });
      })
      .catch(() => null);
  }, [find, navigate]);

  return null;
}