import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Eye, EyeSlash, ArrowsInSimple } from "@phosphor-icons/react/ssr";

// Keep the running canvas, audio buses, draft and socket mounted in their
// original place. Exclude every sibling from keyboard navigation as well.
export function useImmersion(root: RefObject<HTMLDivElement | null>) {
  const [active, setActive] = useState(false);
  const [comments, toggle] = useState(true);
  const [show, reveal] = useState(false);
  const timer = useRef(0);
  function controls() {
    clearTimeout(timer.current);
    reveal(true);
    timer.current = window.setTimeout(() => reveal(false), 3000);
  }
  function enter() {
    setActive(true);
    controls();
  }
  function leave() {
    clearTimeout(timer.current);
    setActive(false);
    const url = new URL(location.href);
    if (url.searchParams.get("immersive") === "1") {
      url.searchParams.delete("immersive");
      url.searchParams.delete("comments");
      history.replaceState(history.state, "", url);
    }
  }
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    const id = window.setTimeout(() => {
      if (p.get("immersive") === "1") {
        if (p.get("comments") === "0") toggle(false);
        setActive(true);
        reveal(true);
        timer.current = window.setTimeout(() => reveal(false), 3000);
      }
    }, 0);
    return () => {
      clearTimeout(id);
      clearTimeout(timer.current);
    };
  }, []);
  useLayoutEffect(() => {
    const room = root.current;
    if (!room || !active) return;
    const stage = room.closest<HTMLElement>(".ny-stage")!;
    const body = document.documentElement;
    const x = window.scrollX,
      y = window.scrollY;
    const hidden: HTMLElement[] = [];
    let el: HTMLElement | null = room;
    while (el.parentElement && el !== document.body) {
      for (const other of el.parentElement.children) {
        if (other !== el && other instanceof HTMLElement && !other.inert && other.tagName !== "SCRIPT") {
          other.setAttribute("inert","");
          other.setAttribute("data-px-quiet","");
          hidden.push(other);
        }
      }
      el = el.parentElement;
    }
    stage.setAttribute("data-immersive","true");
    body.dataset.campQuiet = "";
    room.focus({ preventScroll: true });
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopImmediatePropagation();
        leave();
      } else if (e.key === "Tab") controls();
      else if (e.key.startsWith("Arrow") && e.target === room) {
        e.preventDefault();
        room?.querySelector<HTMLElement>(".px-skewer")?.focus({ preventScroll: true });
      }
    }
    window.addEventListener("keydown", key, true);
    return () => {
      window.removeEventListener("keydown", key, true);
      for (const other of hidden) {
        other.removeAttribute("inert");
        other.removeAttribute("data-px-quiet");
      }
      delete body.dataset.campQuiet;
      stage.removeAttribute("data-immersive");
      window.scrollTo({ left: x, top: y, behavior: "instant" });
      if (room.isConnected) room.querySelector<HTMLElement>(".px-immerse")?.focus({ preventScroll: true });
    };
  }, [active, root]);
  return {
    active,
    comments,
    enter,
    controls,
    bar(zh: boolean) {
      return (
        active && (
          <div className="px-peek" data-open={show} onFocus={controls}>
            <button
              type="button"
              aria-pressed={comments}
              onClick={() => {
                toggle(!comments);
                controls();
              }}
            >
              {comments ? <Eye /> : <EyeSlash />}
              {comments ? (zh ? "隐藏弹幕" : "Hide messages") : zh ? "显示弹幕" : "Show messages"}
            </button>
            <button type="button" onClick={leave}>
              <ArrowsInSimple />
              {zh ? "退出沉浸" : "Exit focus"}
            </button>
          </div>
        )
      );
    },
  };
}
