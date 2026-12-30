import { useEffect, useState } from "react";

export const eventPath = "/new-year/2026";
export const images = "/new-year/2026";
const start = Date.parse("2026-12-27T00:00:00+07:00");
const midnight = Date.parse("2027-01-01T00:00:00+07:00");
const end = Date.parse("2027-01-02T00:00:00+07:00");

// The party happens in Chiang Mai. The existing visitor countdown remains local.
export function season(now: number) {
  if (now < start) return "before";
  if (now < midnight) return "invitation";
  if (now < end) return "celebration";
  return "archive";
}

export function useSeason(initialNow: number) {
  const [phase, setPhase] = useState(() => season(initialNow));
  const festive = phase === "invitation" || phase === "celebration";
  useEffect(() => {
    if (!festive) return;
    // Keep the site's original tab icon and toolbar colour for every other route.
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const previousIcon = icon?.getAttribute("href");
    const previousTheme = theme?.content;
    if (icon) icon.href = images + "/favicon.svg";
    if (theme) theme.content = "#0e1c38";
    return () => {
      if (icon && previousIcon) icon.setAttribute("href", previousIcon);
      if (theme && previousTheme) theme.content = previousTheme;
    };
  }, [festive]);

  useEffect(() => {
    let timer: number;
    function update() {
      clearTimeout(timer);
      const now = Date.now();
      setPhase(season(now));
      const next = [start, midnight, end].find(boundary => boundary > now);
      if (next && !document.hidden) timer = window.setTimeout(update, Math.min(next - now, 86_400_000));
    }
    update();
    window.addEventListener("pageshow", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pageshow", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return phase;
}
