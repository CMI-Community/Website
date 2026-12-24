import { connectInteractions } from "./interaction";

// The React site and the standalone Workers use the same disclosure behaviour.
export function connectNavigation(root: HTMLElement, { reactRouter = false } = {}) {
  const opened = () => root.querySelector<HTMLDetailsElement>(".cm-drop[open]");
  const close = (panel = opened()) => {
    if (panel) panel.open = false;
  };
  const languageUrl = (link: HTMLAnchorElement) => {
    const url = new URL(location.href);
    const en = link.lang === "en";
    if (/^\/(?:(?:en|th)\/)?project\//.test(url.pathname)) {
      url.pathname = (en ? "/en" : "") + url.pathname.replace(/^\/(en|th)\//, "/");
      url.searchParams.delete("lang");
    } else url.searchParams.set("lang", en ? "en" : "zh");
    return url.href;
  };
  const click = (event: MouseEvent) => {
    if (!(event.target instanceof Element)) return;
    // Browsers without support for grouped details also close the previous menu.
    const trigger = event.target.closest(".cm-trigger");
    if (trigger && !trigger.parentElement?.hasAttribute("open")) close();
    const link = event.target.closest<HTMLAnchorElement>("a");
    if (!link) return;
    close();
    if (!link.matches(".cm-language a") || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const target = languageUrl(link);
    if (!link.hasAttribute("aria-current") || location.pathname.startsWith("/th/project/")) location.replace(target);
  };
  const outside = (event: Event) => {
    if (event.target instanceof Node && !root.contains(event.target)) close();
  };
  const escape = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    const active = opened();
    active?.querySelector<HTMLElement>("summary")?.focus();
    close(active);
  };
  const resize = () => {
    const active = opened();
    if (active && !active.getClientRects().length) close(active);
  };
  const languages = () => {
    for (const link of Array.from(root.querySelectorAll<HTMLAnchorElement>(".cm-language a"))) {
      link.href = languageUrl(link);
    }
  };
  languages();
  const events = new AbortController();
  const options = { signal: events.signal };
  connectInteractions(events.signal, reactRouter);
  root.addEventListener("click", click, options);
  document.addEventListener("pointerdown", outside, options);
  document.addEventListener("focusin", outside, options);
  document.addEventListener("keydown", escape, options);
  window.addEventListener("resize", resize, options);
  window.addEventListener("hashchange", languages, options);
  return () => {
    close();
    events.abort();
  };
}
