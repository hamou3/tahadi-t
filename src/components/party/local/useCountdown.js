import { useEffect, useState } from "react";

/** مؤقت بسيط للعب على جهاز واحد: يعد تنازلياً طالما running. */
export default function useCountdown(seconds, running) {
  const [left, setLeft] = useState(seconds);

  useEffect(() => {
    setLeft(seconds);
  }, [seconds]);

  useEffect(() => {
    if (!running || left <= 0) return undefined;
    const id = setTimeout(() => setLeft((value) => value - 1), 1000);
    return () => clearTimeout(id);
  }, [running, left]);

  return left;
}