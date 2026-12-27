import { useEffect, useState } from "react";

const SECOND = 1000;

// The seconds until `target` (an ISO time), or 0 when it has passed or there is no target.
// It counts from the real clock every time, so it stays right when a hidden tab is slowed down.
export function useCountdown(target: string | null): number {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (target === null) return;
    const timerId = setInterval(() => setNow(Date.now()), SECOND);
    return () => clearInterval(timerId);
  }, [target]);

  if (target === null) return 0;
  return Math.max(0, Math.ceil((new Date(target).getTime() - now) / SECOND));
}
