import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { TiltState } from "./glass/tilt";
import type { Scene } from "./glass/render";
import type { mount } from "./glass/mount";

const Poem = lazy(() => import("./poem/GlassPoem"));
const currentScene = { mode: 5, strength: 1 } as const;

// An ordinary SSR image reserves the space and stays visible until the GPU
// completes its first draw. Any supported image, video or canvas shares the
// same 900 × 600 artwork coordinates as the logo.
export function GlassLogo({
  scene,
  zh = false,
  festival = false,
  trigger,
}: {
  scene?: Partial<Scene>;
  zh?: boolean;
  festival?: boolean;
  trigger?: React.ReactNode;
}) {
  const pane = useRef<HTMLDivElement>(null);
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    function restore() {
      try {
        if (localStorage.getItem("cmi-glass-v2")) setLoaded(true);
      } catch {
        /* private mode */
      }
    }
    restore();
    window.addEventListener("storage", restore);
    return () => window.removeEventListener("storage", restore);
  }, []);
  const [reading, setReading] = useState(false);
  const defer=!!trigger && !reading;
  const layer = useRef<HTMLCanvasElement>(null);
  const still = useRef<HTMLImageElement>(null);
  const [useWebp, setUseWebp] = useState(false);
  const controller = useRef<ReturnType<typeof mount> | null>(null);
  const [ready, setReady] = useState(false);
  const [tilt, setTilt] = useState<TiltState>("hidden");
  const animated = !scene || scene.mode === 5;
  useEffect(() => {
    const canvas = layer.current;
    if (!canvas || defer) return;
    let dead = false;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    function start() {
      if (!canvas || dead || reduced.matches || controller.current) return;
      void import("./glass/mount")
        .then(({ mount }) => {
          if (dead || reduced.matches || controller.current) return;
          controller.current = mount(canvas, {
            scope: canvas.closest<HTMLElement>(".cm-hero") ?? canvas,
            scene: scene ?? currentScene,
            onReady: () => setReady(true),
            onTilt: setTilt,
            onFail: () => setReady(false),
          });
        })
        .catch(() => {
          /* Keep the server-rendered image. */
        });
    }
    function stop() {
      controller.current?.destroy();
      controller.current = null;
    }
    function preference() {
      if (reduced.matches) {
        stop();
        setReady(false);
      } else start();
    }
    // Give the high-resolution fallback a paint before compiling WebGL.
    const image = still.current;
    if (image)
      void image
        .decode()
        .catch(() => {})
        .then(() => {
          if (!dead) requestAnimationFrame(() => requestAnimationFrame(start));
        });
    else start();
    reduced.addEventListener("change", preference);
    return () => {
      dead = true;
      reduced.removeEventListener("change", preference);
      stop();
    };
  }, [scene, defer]);

  const tracking = tilt === "on";
  const tiltLabel = zh
    ? tracking
      ? "关闭倾斜感光"
      : "开启倾斜感光"
    : tracking
      ? "Turn off tilt lighting"
      : "Turn on tilt lighting";
  return (
    <>
      <div className="cm-glass" aria-hidden="true">
        <div className="cm-pane" ref={pane}>
          <canvas ref={layer} width={3} height={2} />
          <picture>
            {!useWebp && (
              <>
                <source
                  type="image/avif"
                  media="(max-width: 740px)"
                  srcSet="/welcome/glass/still-v2-1200.avif"
                />
                <source type="image/avif" srcSet="/welcome/glass/still-v2-1800.avif" />
              </>
            )}
            <img
              ref={still}
              src="/welcome/glass/still-v2.webp"
              width="1800"
              height="1200"
              alt=""
              fetchPriority="high"
              decoding="async"
              onError={() => setUseWebp(true)}
            />
          </picture>
          <div className="gp-layer" ref={setHost} />
        </div>
      </div>
      {animated && (
        <div className="cm-ripple-controls" role="group" aria-label={zh ? "玻璃互动" : "Glass controls"}>
          <button
            type="button"
            className="cm-read"
            disabled={!host}
            aria-haspopup="dialog"
            aria-expanded={reading}
            onClick={() => {
              setLoaded(true);
              setReading(true);
            }}
          >
            {trigger ?? <><svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M2.2 6.2c3.6-.5 6.8-.1 9.8 1.8 3-1.9 6.2-2.3 9.8-1.8-.2 6.6-2.5 11.1-6.4 11.1-1.9 0-2.2-2.1-3.4-2.1s-1.5 2.1-3.4 2.1C4.7 17.3 2.4 12.8 2.2 6.2Z" />
              <path d="M5.9 10.7c1.5-.4 2.6.1 3.6 1.4m8.6-1.4c-1.5-.4-2.6.1-3.6 1.4" />
            </svg>
            {festival ? (zh ? "创作我的 CMI Logo" : "Create my CMI Logo") : "cosplay"}</>}
          </button>
          {!trigger && ready && tilt !== "hidden" && (
            <>
              <button
                className="cm-tilt"
                type="button"
                title={tiltLabel}
                aria-label={tiltLabel}
                aria-pressed={tracking}
                disabled={tilt === "waiting"}
                onClick={() => void controller.current?.toggleTilt?.()}
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.55"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="6.75" y="3.25" width="10.5" height="17.5" rx="2.5" transform="rotate(25 12 12)" />
                  <path d="M9 17.4l1.4.65M6 3.8a9.5 9.5 0 0 0-4 7m16 9.4a9.5 9.5 0 0 0 4-7" />
                </svg>
                {zh ? "感光" : "Tilt"}
              </button>
              {(tilt === "denied" || tilt === "missing") && (
                <span className="cm-tilt-tip" role="status">
                  {tilt === "denied"
                    ? zh
                      ? "请允许动作与方向访问，或用手指滑动。"
                      : "Allow motion access or swipe to move the light."
                    : zh
                      ? "暂未感应到倾斜，可用手指滑动。"
                      : "No tilt detected. Swipe to move the light."}
                </span>
              )}
            </>
          )}
        </div>
      )}
      {loaded && host && (
        <Suspense fallback={null}>
          <Poem
            open={reading}
            festival={festival}
            cameraAvailable={ready && animated}
            host={host}
            zh={zh}
            pane={pane}
            controller={controller}
            leave={() => setReading(false)}
          />
        </Suspense>
      )}
    </>
  );
}
