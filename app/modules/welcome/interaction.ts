// This file also ships as a plain browser module on the tools and program sites.
const publicOrigins = ["https://cmi.community", "https://program.cmi.community", "https://tool.cmi.community"];

export function outsideSite(href: string) {
  try {
    const target = new URL(href, "https://cmi.community");
    return /^https?:$/.test(target.protocol) && !publicOrigins.includes(target.origin);
  } catch {
    return false;
  }
}

export function linkWindow(href: string) {
  return outsideSite(href) ? { target: "_blank", rel: "noopener noreferrer" } : {};
}

// Register once, before React Router. Window history events at the target are
// dispatched in registration order, including in browsers with no capture phase.
let activeModalHistory: ((event: PopStateEvent) => void) | undefined;
export function onModalHistory(event: PopStateEvent) {
  activeModalHistory?.(event);
}

export function connectInteractions(signal: AbortSignal, reactRouter = false) {
  if (document.body.classList.contains("cm-shaodian") && !location.hash) {
    history.replaceState(history.state, "", "#board");
  }
  const internal = (url: URL) => url.origin === location.origin || publicOrigins.includes(url.origin);
  const previous = document.referrer ? new URL(document.referrer) : null;
  // Only traverse browser history for an actual site arrival. Never use a query
  // parameter as a redirect, or send somebody who opened a bookmark off-site.
  const cameFromSite = previous && internal(previous) && history.length > 1
    && !(previous.origin === location.origin && previous.pathname === location.pathname);
  const parent = document.querySelector<HTMLAnchorElement>("[data-cm-back]");
  if (parent) {
    parent.addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      if (cameFromSite) history.back();
      else location.replace(parent.href);
    }, { signal });
  }

  // A change of section is part of the current document. Leave forms, tools'
  // application routes and controls with custom click handlers to their owners.
  document.addEventListener("click", event => {
    if (event.defaultPrevented || event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const a = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
    if (!a || a.hasAttribute("download")) return;
    if (a.matches(".cm-language a")) return;
    const url = new URL(a.href, location.href);
    if (internal(url) && a.target === "_blank" && !a.matches('[data-print],[href*="/print/"],.full,.original')) {
      a.removeAttribute("target");
      a.relList.remove("noreferrer");
    }
    if (!a.matches(".cm-header a,.reading-nav a,.cm-shell a,.workshop-links a,.dojo-links a,.cooperation-page a") ||
        !url.hash || url.origin !== location.origin || url.pathname !== location.pathname || url.search !== location.search) return;
    const dest = document.getElementById(url.hash.slice(1));
    if (!dest) return;
    event.preventDefault();
    history.replaceState(history.state, "", url);
    dest.scrollIntoView({ block: "start" });
    window.dispatchEvent(new Event("hashchange"));
  }, { signal });

  // Native dialogs and React lightboxes both own their close/focus logic.
  // Add one same-document history entry per visible layer. Moving between
  // images or changing a filter within the layer must not add entries.
  const selector = 'dialog[open],[role="dialog"][aria-modal="true"],[data-cm-layer]:not([hidden])';
  const layers: HTMLElement[] = [];
  let unwinding = false;
  function sync() {
    if (unwinding) return;
    const visible = Array.from(document.querySelectorAll<HTMLElement>(selector))
      .filter(el => el.getClientRects().length && (el instanceof HTMLDialogElement || el.querySelector("[data-cm-dismiss]")));
    const count = layers.length;
    layers.splice(0, count, ...visible);
    if (visible.length < count && history.state?.cmLayer === count) {
      unwinding = true;
      history.go(visible.length - count);
    }
    for (let i = count; i < visible.length; i++) {
      history.pushState({ ...history.state, cmLayer: i + 1 }, "", location.href);
    }
  }
  const pop = (event: PopStateEvent) => {
    const depth = event.state?.cmLayer ?? 0;
    // A modal pop keeps the current route. If React Router processes it as a
    // navigation, the loader can finish after the next click and scroll to top.
    // Only consume our layer transitions. Normal Back and tool routes pass through.
    if (reactRouter && (unwinding || layers.length > 0 || depth > 0)) {
      event.stopImmediatePropagation();
    }
    if (unwinding) {
      unwinding = false;
      sync();
      return;
    }
    while (layers.length > depth) {
      const panel = layers.pop()!;
      // Consume the layer entry without discarding unsaved glass edits.
      // The next Back can still navigate away from this document.
      if (panel.hasAttribute("data-cm-explicit-close")) continue;
      if (panel instanceof HTMLDialogElement) panel.close();
      else panel.querySelector<HTMLButtonElement>("[data-cm-dismiss]")?.click();
    }
    // A stale entry revisited with Forward must not close an unrelated page.
    if (depth > layers.length) history.replaceState({ ...history.state, cmLayer: 0 }, "");
  };
  if (reactRouter) {
    activeModalHistory = pop;
    signal.addEventListener("abort", () => {
      if (activeModalHistory === pop) activeModalHistory = undefined;
    });
  } else {
    window.addEventListener("popstate", pop, { signal });
  }
  const observer = new MutationObserver(records => {
    if (records.some(r => r.type === "attributes" ? r.target instanceof HTMLDialogElement ||
        (r.target instanceof Element && r.target.hasAttribute("data-cm-layer")) :
      Array.from(r.addedNodes).concat(Array.from(r.removedNodes)).some(node => node instanceof Element && (node.matches(selector) || node.querySelector(selector))))) sync();
  });
  observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["open", "hidden"] });
  signal.addEventListener("abort", () => observer.disconnect(), { once: true });
  sync();
}
