import { useLocation } from "react-router";

// Published stories and series keep their original language. Changing the
// navigation locale must never trigger an article translation request.
export function useReadingLinks() {
  const { search } = useLocation();
  const en = new URLSearchParams(search).get("lang") === "en";
  return {
    en,
    link: (path: string) => en ? path + (path.includes("?") ? "&" : "?") + "lang=en" : path,
  };
}
