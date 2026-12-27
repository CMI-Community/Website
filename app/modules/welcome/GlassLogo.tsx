import { lazy, Suspense, useEffect, useRef, useState } from "react";
import type { TiltState } from "./glass/tilt";
import type { Scene } from "./glass/render";
import type { mount } from "./glass/mount";

const Poem = lazy(() => import("./poem/GlassPoem"));
const currentScene = { mode: 5, strength: 1 } as const;

// An ordinary SSR image reserves the space and stays visible until the GPU
// completes its first draw. Any supported image, video or canvas shares the
// same 900 × 600 artwork coordinates as the logo.
export function GlassLogo({ scene, zh = false }: { scene?: Partial<Scene>; zh?: boolean }) {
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
  const layer = useRef<HTMLCanvasElement>(null);
  const still = useRef<HTMLImageElement>(null);
  const [useWebp, setUseWebp] = useState(false);
  const controller = useRef<ReturnType<typeof mount> | null>(null);
  const [ready, setReady] = useState(false);
  const [tilt, setTilt] = useState<TiltState>("hidden");
  const [paused, setPaused] = useState(false);
  const [shown, setShown] = useState(true);
  const animated = !scene || scene.mode === 5;
  useEffect(() => {
    const canvas = layer.current;
    if (!canvas) return;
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
  }, [scene]);

  useEffect(() => {
    if (!ready || !animated) return;
    controller.current?.set({ mode: shown ? 5 : 0 });
    controller.current?.pause(paused && shown);
  }, [ready, animated, shown, paused]);

  const tracking = tilt === "on";
  const tiltLabel = zh
    ? tracking
      ? "关闭倾斜感光"
      : "开启倾斜感光"
    : tracking
      ? "Turn off tilt lighting"
      : "Turn on tilt lighting";
  const play = !shown || paused;
  const playback = zh ? (play ? "播放光纹" : "暂停光纹") : play ? "Play ripples" : "Pause ripples";
  const compare = zh ? (shown ? "隐藏光纹" : "显示光纹") : shown ? "Hide ripples" : "Show ripples";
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
          <svg
            viewBox="0 0 24 24"
            width="18"
            height="18"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 21 16 8m-11 11 1-8 7-7a5 5 0 1 1 7 7l-3 3-4 1 1.4 1.5-2.5 2.1L5 19Z" />
          </svg>
          {zh ? "读诗" : "Read poem"}
        </button>
      )}
      {loaded && host && (
        <Suspense fallback={null}>
          <Poem
            open={reading}
            host={host}
            zh={zh}
            pane={pane}
            controller={controller}
            leave={() => setReading(false)}
          />
        </Suspense>
      )}
      {animated && ready && (
        <div className="cm-ripple-controls" role="group" aria-label={zh ? "玻璃光纹" : "Glass ripples"}>
          {tilt !== "hidden" && (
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
          <button
            type="button"
            title={playback}
            aria-label={playback}
            onClick={() => {
              setShown(true);
              setPaused(!play);
            }}
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              {play ? (
                <path d="M6 4.5a1 1 0 0 1 1.53-.85L20 11.15a1 1 0 0 1 0 1.7L7.53 20.35A1 1 0 0 1 6 19.5Z" />
              ) : (
                <>
                  <rect x="6" y="4" width="4" height="16" rx="1" />
                  <rect x="14" y="4" width="4" height="16" rx="1" />
                </>
              )}
            </svg>
          </button>
          <button type="button" title={compare} aria-label={compare} onClick={() => setShown(!shown)}>
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m2.6 8.4 9.4-5 9.4 5-9.4 5zM3 13l9 4.6 9-4.6M3 17l9 4.6 9-4.6" />
              {!shown && <path d="M3 2.5 21 21.5" />}
            </svg>
          </button>
        </div>
      )}
    </>
  );
}
