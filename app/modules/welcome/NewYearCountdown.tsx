import { useEffect, useState } from "react";

const minute = 60_000;
const chiangMaiMidnight = Date.parse("2027-01-01T00:00:00+07:00");

function localMidnight() {
  try {
    // The local constructor uses the device's offset on January 1, including DST.
    if (Intl.DateTimeFormat().resolvedOptions().timeZone) return new Date(2027, 0, 1).getTime();
  } catch {
    // Some browsers restrict access to the system time zone.
  }
  return chiangMaiMidnight;
}

export function NewYearCountdown({ zh, initialNow }: { zh: boolean; initialNow: number }) {
  // Start with the same Chiang Mai snapshot on the server and during hydration.
  const [remaining, setRemaining] = useState(chiangMaiMidnight - initialNow);
  useEffect(() => {
    let timeout: number;
    function refresh() {
      window.clearTimeout(timeout);
      const left = localMidnight() - Date.now();
      setRemaining(left);
      if (left > 0 && !document.hidden) {
        timeout = window.setTimeout(refresh, left % minute || minute);
      }
    }
    refresh();
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("pageshow", refresh);
    return () => {
      window.clearTimeout(timeout);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("pageshow", refresh);
    };
  }, []);

  if (remaining <= 0) return null;
  const totalMinutes = Math.ceil(remaining / minute);
  const days = Math.floor(totalMinutes / 1440);
  const hours = Math.floor(totalMinutes / 60) % 24;
  const minutes = totalMinutes % 60;

  return <div className="cm-countdown">
    <span>{zh ? "2023 至 2026" : "2023–2026"}</span>
    <span role="timer">
      {zh ? "距 2027 还有 " : null}
      <b>{days}</b>{zh ? " 天 " : days === 1 ? " day " : " days "}
      <b>{hours}</b>{zh ? " 小时 " : " hr "}
      <b>{minutes}</b>{zh ? " 分钟" : " min until 2027"}
    </span>
  </div>;
}
