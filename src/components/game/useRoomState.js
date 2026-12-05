import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { base44 } from "@/api/base44Client";
import { getRoomState } from "@/lib/game-fns";

const POLL_MS = 6000;
const SUBSCRIBE_DEBOUNCE_MS = 1200;

/**
 * حالة الغرفة الحية: قراءة أولية، ثم مزامنة لحظية عبر الاشتراك في سجل الغرفة،
 * مع إعادة قراءة دورية بطيئة تعالج انقطاع الشبكة. القراءة الواحدة تُشارَك بين
 * كل الطلبات المتزامنة فلا يتكرر الاتصال بالخادم عند كل حدث.
 */
export function useRoomState(roomId) {
  const fetchState = useServerFn(getRoomState);
  const [state, setState] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [offset, setOffset] = useState(0);
  const inflight = useRef(null);

  const refresh = useCallback(() => {
    if (inflight.current) return inflight.current;
    const run = (async () => {
      try {
        const result = await fetchState({ data: { roomId } });
        if (!result?.ok) {
          setError(result?.error || "تعذّر تحميل الغرفة.");
        } else {
          setOffset(new Date(result.state.serverNow).getTime() - Date.now());
          setState(result.state);
          setError("");
        }
      } catch {
        setError("تعذّر الاتصال بالخادم. جارٍ إعادة المحاولة…");
      } finally {
        inflight.current = null;
        setLoading(false);
      }
    })();
    inflight.current = run;
    return run;
  }, [fetchState, roomId]);

  // المزامنة تُربط بمعرّف الغرفة وحده، وتقرأ دالة القراءة من مرجع،
  // حتى لا يعاد تركيب المستمعين مع كل تحديث للشاشة فيتكرر الطلب بلا توقف.
  const refreshRef = useRef(refresh);
  useEffect(() => {
    refreshRef.current = refresh;
  }, [refresh]);

  useEffect(() => {
    refreshRef.current();
    let timer = null;
    const schedule = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        refreshRef.current();
      }, SUBSCRIBE_DEBOUNCE_MS);
    };
    const unsubscribe = base44.entities.Room.subscribe((event) => {
      const changedId = event?.data?.id ?? event?.id;
      if (changedId === roomId) schedule();
    });
    const interval = setInterval(() => {
      if (!document.hidden) refreshRef.current();
    }, POLL_MS);
    const onOnline = () => refreshRef.current();
    const onVisible = () => {
      if (!document.hidden) refreshRef.current();
    };
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      if (typeof unsubscribe === "function") unsubscribe();
      if (timer) clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [roomId]);

  return { state, error, loading, refresh, offset };
}