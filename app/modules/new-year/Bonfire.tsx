import { createFire } from "./flames";
import { useEffect, useId, useRef } from "react";

// The campsite uses a fixed world coordinate system. Only the hot layer redraws.
export function Bonfire({ heat = 1, sticks = 0 }: { heat?: number; sticks?: number }) {
  const fuel = useRef({ heat, sticks });
  useEffect(() => {
    fuel.current = { heat, sticks };
  }, [heat, sticks]);
  const canvas = useRef<HTMLCanvasElement>(null);
  const id = useId().replace(/[^a-z0-9]/gi, "");
  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    const c = el.getContext("2d");
    if (!c) return;
    const quiet = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0,
      onscreen = false,
      last = -1,
      elapsed = 0.6;
    const paint = createFire(c);
    function tick(now: number) {
      const gap = now - last,
        rest = quiet.matches;
      if (gap >= (rest ? 110 : 32)) {
        elapsed += Math.min(gap, 150) * (rest ? 0.00016 : 0.001);
        paint(elapsed, fuel.current.heat, fuel.current.sticks);
        last = now;
      }
      frame = requestAnimationFrame(tick);
    }
    function update() {
      cancelAnimationFrame(frame);
      if (onscreen && !document.hidden) frame = requestAnimationFrame(tick);
    }
    paint(elapsed, fuel.current.heat, fuel.current.sticks);
    const observer = new IntersectionObserver((entries) => {
      onscreen = entries[0].isIntersecting;
      update();
    });
    observer.observe(el);
    quiet.addEventListener("change", update);
    document.addEventListener("visibilitychange", update);
    update();
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      quiet.removeEventListener("change", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return (
    <div className="ny-embers" data-cold={!heat} aria-hidden="true">
      <svg className="ny-hills" viewBox="0 0 1000 580" preserveAspectRatio="none">
        <defs>
          <linearGradient id={id + "ridge"} x2="0" y2="1">
            <stop stopColor="#354777" />
            <stop offset="1" stopColor="#111832" />
          </linearGradient>
          <radialGradient id={id + "ground"}>
            <stop stopColor="#ef6e31" stopOpacity=".56" />
            <stop offset="1" stopColor="#44222c" stopOpacity="0" />
          </radialGradient>
          <radialGradient id={id + "lamp"}>
            <stop stopColor="#ffbb4d" stopOpacity=".65" />
            <stop offset=".4" stopColor="#ffab36" stopOpacity=".15" />
            <stop offset="1" stopColor="#ffac4f" stopOpacity="0" />
          </radialGradient>
          <path
            id={id + "pine"}
            d="M0 0L-2-28l-22 6 6-6-13 3 10-8-5 1 14-13-9 4 4-6-9 3 13-13-4-1 9-13-8 2 9-12-5 2 8-14-4 1L0-114 4-96 8-89 5-90 13-77 9-79 18-67 10-70 17-58 13-59 26-45 17-49 20-43 10-47 29-29 22-32 32-23 16-28 22-22 3-27 3 0Z"
          />
        </defs>
        <g className="ny-night-moon" transform="translate(856 115) rotate(-19)">
          <circle r="77" fill={"url(#" + id + "lamp)"} opacity=".44" />
          <path d="M6 -23A24 24 0 1 0 24 8A21 21 0 0 1 6 -23" fill="#fff3bf" />
          <path d="M18 -17q1 7 7 7-6 1-7 8-1-7-7-8 7 0 7-7" fill="#ffe5a3" />
        </g>
        {Array.from({ length: 85 }, (_, i) => (
          <circle
            key={i}
            className={i % 9 === 1 ? "ny-glint" : undefined}
            style={{ animationDelay: -i * 0.23 + "s" }}
            cx={(137 * i + 253) % 997}
            cy={(i * i * 29 + 31) % 380}
            r={i % 7 === 1 ? 1.85 : 1}
            fill="#ffe5a9"
            opacity={0.32 + 0.12 * (i % 6)}
          />
        ))}
        <path
          d="M66 308 178 283 231 295 349 255 442 275 547 263 674 200 709 209 786 186 922 232 1030 209V541H0Z"
          fill={"url(#" + id + "ridge)"}
        />
        <path
          d="M0 286 145 318 257 307 388 350 472 318 545 336 687 287 752 299 835 253 900 265 1000 234V580H0Z"
          fill="#121d3a"
        />
        {Array.from({ length: 78 }, (_, i) => (
          <ellipse
            key={i}
            cx={(i * 263 + 122) % 993}
            cy={399 - (i % 6) * 5 + Math.sin(i) * 9}
            rx={1.5 + (i % 3)}
            ry="1.4"
            opacity=".77"
            fill="#ffd18a"
          />
        ))}
        <g fill="#101936">
          {Array.from({ length: 55 }, (_, i) => (
            <use
              key={i}
              href={"#" + id + "pine"}
              transform={
                "translate(" +
                i * 19 +
                " " +
                (380 + Math.sin(0.39 * i) * 9 - 58 * Math.pow((i - 26) / 26, 2)) +
                ") scale(" +
                (0.19 + 0.15 * (i % 4) + 0.69 * Math.pow((i - 26) / 26, 4)) +
                ")"
              }
            />
          ))}
        </g>
        <path d="M0 411 Q208 394 335 426T763 416 Q941 394 1000 329V580H0Z" fill="#0a1126" />
        <g fill="#0a1126">
          {Array.from({ length: 28 }, (_, i) => (
            <use
              key={i}
              href={"#" + id + "pine"}
              transform={
                "translate(" +
                (i % 2 ? 1006 - i * 9 : i * 8) +
                " " +
                (452 + Math.sin(0.67 * i) * 11) +
                ") scale(" +
                (1.4 - 0.047 * i) * (1.12 + 0.41 * (i % 3)) +
                ")"
              }
            />
          ))}
        </g>
        <ellipse cx="555" cy="462" rx="418" ry="94" fill={"url(#" + id + "ground)"} />
        <g className="ny-bulbs">
          <path d="M0 0Q400 56 1000 4" stroke="#050d21" strokeWidth="3" fill="none" />
          {Array.from({ length: 18 }, (_, i) => {
            const n = (i + 0.4) / 18,
              x = 800 * n + 200 * n * n,
              y = 112 * n - 108 * n * n;
            return (
              <g key={i} transform={"translate(" + x + " " + y + ")"}>
                <path d="M0 0v12" stroke="#110f26" strokeWidth="3" />
                <circle cy="14" r="27" fill={"url(#" + id + "lamp)"} />
                <ellipse cy="14" rx="4" ry="6" fill={i % 3 ? "#ffce60" : "#fff2ce"} />
              </g>
            );
          })}
        </g>
      </svg>
      <canvas ref={canvas} width="640" height="540" />
    </div>
  );
}
