// The React site and the standalone Workers use the same disclosure behaviour.
export function connectNavigation(root: HTMLElement) {
  let active: HTMLButtonElement | null = null;
  const show = (button: HTMLButtonElement | null) => {
    active?.setAttribute("aria-expanded", "false");
    active = button;
    active?.setAttribute("aria-expanded", "true");
  };
  const click = (event: MouseEvent) => {
    if (!(event.target instanceof Element)) return;
    const trigger = event.target.closest<HTMLButtonElement>(".cm-trigger");
    if (trigger) show(active === trigger ? null : trigger);
    const link = event.target.closest<HTMLAnchorElement>("a");
    if (!link) return;
    show(null);
    if (!link.matches(".cm-language a") || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const target = new URL(location.href);
    target.searchParams.set("lang", link.lang === "en" ? "en" : "zh");
    if (!link.hasAttribute("aria-current")) location.replace(target.href);
  };
  const outside = (event: Event) => {
    if (active && event.target instanceof Node && !root.contains(event.target)) show(null);
  };
  const escape = (event: KeyboardEvent) => {
    if (active && event.key === "Escape") {
      active.focus();
      show(null);
    }
  };
  const resize = () => {
    if (active && !active.getClientRects().length) show(null);
  };
  const languages = () => {
    for (const link of Array.from(root.querySelectorAll<HTMLAnchorElement>(".cm-language a"))) {
      const url = new URL(location.href);
      url.searchParams.set("lang", link.lang === "en" ? "en" : "zh");
      link.href = url.href;
    }
  };
  languages();
  const events = new AbortController();
  const options = { signal: events.signal };
  root.addEventListener("click", click, options);
  document.addEventListener("pointerdown", outside, options);
  document.addEventListener("focusin", outside, options);
  document.addEventListener("keydown", escape, options);
  window.addEventListener("resize", resize, options);
  window.addEventListener("hashchange", languages, options);
  return () => {
    show(null);
    events.abort();
  };
}
