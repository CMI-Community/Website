import { useEffect, useId, useRef } from "react";

// The campsite uses a fixed world coordinate system. Only the hot layer redraws.
export function Bonfire() {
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
      last = -100;
    function draw(g: CanvasRenderingContext2D, t: number) {
      g.clearRect(0, 0, 640, 540);
      const glow = g.createRadialGradient(320, 370, 0, 320, 370, 215 + Math.sin(t * 5) * 12);
      glow.addColorStop(0, "#ffd062d9");
      glow.addColorStop(0.42, "#ff64184a");
      glow.addColorStop(1, "#fe440000");
      g.fillStyle = glow;
      g.fillRect(0, 0, 640, 540);
      // Colour, height and wind shear vary along each tongue of flame.
      for (let layer = 0; layer < 4; layer++) {
        const scale = [1, 0.83, 0.57, 0.32][layer];
        g.fillStyle = ["#f13a12df", "#ff7516", "#ffbf24", "#fff6ab"][layer];
        for (let i = 0; i < 11; i++) {
          const k = i - 5,
            u = t * (4.1 + (i % 4) * 0.52) + i * 12.3;
          const x = 320 + k * 16 * scale,
            y = 414 - Math.abs(k) * 1.1;
          const w = (32 + 6 * Math.sin(2 * u)) * Math.sqrt(scale);
          const h = scale * (246 - 26 * Math.abs(k)) * (0.86 + 0.16 * Math.sin(u) + 0.09 * Math.cos(1.8 * u));
          const shift = h * (0.16 * Math.sin(3 * t) + 0.15 * Math.sin(0.76 * u));
          const wave = 24 * Math.sin(u + 1) * scale;
          g.beginPath();
          g.moveTo(x - w, y);
          g.bezierCurveTo(
            x - w * 1.56,
            y - h * 0.39,
            x + wave - w * 0.3,
            y - h * 0.3,
            x + shift - w * 0.38,
            y - h * 0.72,
          );
          g.quadraticCurveTo(x + shift - w * 0.5 + wave, y - h * 0.82, x + shift, y - h);
          g.bezierCurveTo(x + shift - wave, y - h * 0.67, x + w + wave, y - h * 0.46, x + w, y);
          g.quadraticCurveTo(x, y + w * 0.66, x - w, y);
          g.fill();
        }
      }
      for (let i = 1; i < 78; i++) {
        const a = (t * (0.23 + (i % 9) * 0.04) + i * 0.618) % 1;
        const x = 320 + Math.sin(i * 7.21) * (81 + 80 * a) + 30 * a * Math.sin(6 * a + i + t) + 45 * a;
        const y = 405 - a * (300 + 100 * Math.sin(i));
        g.fillStyle = i % 2 ? "#fff097" : "#ff8c38";
        g.globalAlpha = Math.sin(a * Math.PI) * 0.95;
        g.beginPath();
        g.ellipse(x, y, (1 + (i % 3)) * (1 - a) + 0.35, 3.7 * (1 - a) + 1, Math.sin(t + i), 0, Math.PI * 2);
        g.fill();
      }
      g.globalAlpha = 1;
    }
    function tick(now: number) {
      if (now - last > 32) {
        draw(c!, now / 1000);
        last = now;
      }
      frame = requestAnimationFrame(tick);
    }
    function update() {
      cancelAnimationFrame(frame);
      if (onscreen && !document.hidden && !quiet.matches) frame = requestAnimationFrame(tick);
      else draw(c!, 1.7);
    }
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
    <div className="ny-embers" aria-hidden="true">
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
        </defs>
        {Array.from({ length: 85 }, (_, i) => (
          <circle
            key={i}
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
        <path d="M0 411 Q208 394 335 426T763 416 Q941 394 1000 329V580H0Z" fill="#0a1126" />
        <ellipse cx="555" cy="462" rx="418" ry="94" fill={"url(#" + id + "ground)"} />
        <path d="M0 0Q400 208 1000 4" stroke="#050d21" strokeWidth="3" fill="none" />
        {Array.from({ length: 18 }, (_, i) => {
          const n = (i + 0.4) / 18,
            x = 800 * n + 200 * n * n,
            y = 416 * n - 412 * n * n;
          return (
            <g key={i} transform={"translate(" + x + " " + y + ")"}>
              <path d="M0 0v12" stroke="#110f26" strokeWidth="3" />
              <circle cy="14" r="14" fill="#ffb41d" opacity=".09" />
              <ellipse cy="14" rx="4" ry="6" fill={i % 3 ? "#ffce60" : "#fff2ce"} />
            </g>
          );
        })}
      </svg>
      <canvas ref={canvas} width="640" height="540" />
      <svg className="ny-logs" viewBox="0 0 640 540">
        {[-1, 1].map((n) => (
          <g key={n} transform={"translate(320 431) rotate(" + n * 13 + ")"}>
            <rect x="-116" y="-14" width="232" height="34" rx="9" fill="#54232a" />
            <path
              d="M-108 -10L-63 -14 -32 -12 37 -15 110 -12 M-87 -3l28 -3 23 2M-4 -4l80 -2"
              stroke="#da5426"
              strokeWidth="4"
              fill="none"
              strokeLinecap="round"
            />
            <path d="M-100 14l43 -2 37 3 38 -3 72 1" stroke="#230f20" strokeWidth="6" fill="none" />
            {[-111, 111].map((x) => (
              <g key={x}>
                <ellipse cx={x} cy="3" rx="13" ry="17" fill="#a44729" stroke="#311420" strokeWidth="3" />
                <ellipse cx={x} cy="3" rx="7" ry="10" fill="#672723" stroke="#eb8740" strokeWidth="2" />
              </g>
            ))}
          </g>
        ))}
        {Array.from({ length: 20 }, (_, i) => (
          <path
            key={i}
            d={"M" + (134 + i * 20) + " " + (465 + Math.sin(i * 7) * 17) + "l" + (6 + (i % 4) * 4) + " 0"}
            stroke={i % 4 ? "#e57139" : "#ffe184"}
            strokeWidth={(i % 2) + 2}
            opacity={0.37 + (i % 3) * 0.2}
            strokeLinecap="round"
          />
        ))}
      </svg>
    </div>
  );
}
