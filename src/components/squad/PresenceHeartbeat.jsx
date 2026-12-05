import { useEffect } from "react";
import { useServerFn } from "@tanstack/react-start";
import { markPresence } from "@/lib/squad-fns";

const HEARTBEAT_MS = 60 * 1000;

/**
 * نبضة حضور على كل صفحات التطبيق بعد تسجيل الدخول:
 * يعرف بها زملاء التيم من متصل الآن، ويعرف صاحب الدعوة أن المدعو دخل الموقع.
 */
export default function PresenceHeartbeat() {
  const touch = useServerFn(markPresence);

  useEffect(() => {
    const run = () => {
      if (document.hidden) return;
      touch({ data: {} }).catch(() => null);
    };
    run();
    const id = setInterval(run, HEARTBEAT_MS);
    document.addEventListener("visibilitychange", run);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", run);
    };
  }, [touch]);

  return null;
}