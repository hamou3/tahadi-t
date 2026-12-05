import { useCallback, useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { getPartyState } from "@/lib/party-fns";

const POLL_MS = 1800;

/**
 * حالة لعبة الحفلة: قراءة دورية سريعة لأن الرسم والتخمين يحتاجان تحديثاً شبه لحظي،
 * مع إعادة القراءة عند رجوع التبويب للنشاط.
 */
export function usePartyState(partyId) {
  const fetchState = useServerFn(getPartyState);
  const [state, setState] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [offset, setOffset] = useState(0);
  const inflight = useRef(null);

  const refresh = useCallback(() => {
    if (inflight.current) return inflight.current;
    const run = (async () => {
      try {
        const result = await fetchState({ data: { partyId } });
        if (!result?.ok) {
          setError(result?.error || "تعذّر تحميل اللعبة.");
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
  }, [fetchState, partyId]);

  const started = useRef(false);

  useEffect(() => {
    if (started.current) return undefined;
    started.current = true;
    refresh();
    const id = setInterval(refresh, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
      started.current = false;
    };
  }, [refresh]);

  return { state, error, loading, refresh, offset };
}