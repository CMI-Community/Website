import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Camera, CameraRotate, Stop, UserFocus, Mountains } from "@phosphor-icons/react/ssr";
import type { mount } from "../glass/mount";
import { connect, type Fault, type Lens } from "./session";
import "./camera.css";

const messages: Record<Fault, [string, string]> = {
  permission: [
    "没有获得相机权限。可以在网站设置中允许后重试。",
    "Camera permission is off. Allow it in site settings to try again.",
  ],
  rear: [
    "无法确认后置镜头，已关闭相机。可以试试前置。",
    "No verified rear camera. Try the front camera instead.",
  ],
  device: [
    "镜头不可用，请确认相机已连接且没有被占用。",
    "Check that your camera is connected and available.",
  ],
  ended: ["相机已断开。可以重新选择镜头。", "Camera disconnected. Choose a lens to reconnect."],
  frame: [
    "无法读取镜头画面，相机已关闭。请重新打开页面。",
    "Could not read camera frames. Camera off. Reopen the page in your browser.",
  ],
  vision: [
    "两种本地识别方式都未能启动，已关闭相机。请检查网络后重新载入。",
    "Local trackers could not start. Camera off. Check your connection and reload.",
  ],
};

export function GlassCamera({
  zh,
  controller,
}: {
  zh: boolean;
  controller: RefObject<ReturnType<typeof mount> | null>;
}) {
  const [menu, setMenu] = useState(false);
  const [lens, setLens] = useState<Lens>();
  const [active, setActive] = useState<"full" | "light">();
  const [error, setError] = useState<Fault>();
  const current = useRef<AbortController | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  function stop(fault?: Fault) {
    current.current?.abort();
    current.current = null;
    setLens(undefined);
    setActive(undefined);
    setMenu(Boolean(fault));
    setError(fault);
  }

  useLayoutEffect(() => () => current.current?.abort(), []);
  useLayoutEffect(() => {
    if (!menu) return;
    const dismiss = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setMenu(false);
    };
    document.addEventListener("pointerdown", dismiss, true);
    return () => document.removeEventListener("pointerdown", dismiss, true);
  }, [menu]);

  function choose(kind: Lens) {
    stop();
    const glass = controller.current;
    if (!glass || document.hidden) return;
    const session = new AbortController();
    current.current = session;
    const signal = session.signal;
    signal.addEventListener("abort", () => glass.setLiveView(), { once: true });
    const off = () => stop();
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden) off();
      },
      { signal },
    );
    window.addEventListener("pagehide", off, { signal });
    document.addEventListener("webglcontextlost", off, { capture: true, signal });
    setLens(kind);
    toggle.current?.focus({ preventScroll: true });
    const failed = (reason: Fault) => {
      if (!signal.aborted) stop(reason);
    };
    let ready: "full" | "light" | undefined;
    void connect(
      kind,
      signal,
      (view) => {
        if (signal.aborted) return;
        glass.setLiveView(view);
        const quality = view.kind === "front" && view.lightweight ? "light" : "full";
        if (ready !== quality) {
          ready = quality;
          setActive(quality);
        }
      },
      failed,
    ).catch(() => failed("device"));
  }

  const unavailable = !window.isSecureContext
    ? zh
      ? "请通过 HTTPS 或本机地址打开。"
      : "Open with HTTPS or localhost."
    : !navigator.mediaDevices?.getUserMedia
      ? zh
        ? "当前浏览器无法使用相机。"
        : "Camera access is unavailable in this browser."
      : null;
  const title = zh ? "相机光影" : "Camera light";
  const action =
    active === "light"
      ? zh
        ? "轻量跟随"
        : "Lite mode"
      : lens === "front"
        ? zh
          ? "前置跟随"
          : "Follow me"
        : zh
          ? "后置透景"
          : "Look through";
  const end = zh ? "关闭相机" : "Stop camera";
  return (
    <div
      className="gp-camera"
      ref={root}
      onKeyDown={(e) => {
        if (e.key === "Escape" && menu) {
          setMenu(false);
          toggle.current?.focus();
        }
      }}
    >
      <div className="gp-camera-actions">
        <button
          type="button"
          ref={toggle}
          className="gp-camera-button"
          data-live={active ? true : undefined}
          data-tracking={lens === "front" ? active : undefined}
          aria-expanded={menu}
          aria-label={lens ? (zh ? "切换镜头" : "Switch lens") : title}
          onClick={() => setMenu(!menu)}
        >
          {lens ? <CameraRotate size={19} /> : <Camera size={19} weight="light" />}
          <span role="status">{!lens ? title : active ? action : zh ? "开启中…" : "Starting…"}</span>
        </button>
        {lens && (
          <button
            type="button"
            className="gp-camera-stop"
            aria-label={end}
            title={end}
            onClick={() => {
              stop();
              toggle.current?.focus();
            }}
          >
            <Stop weight="fill" size={14} />
          </button>
        )}
      </div>
      {menu && (
        <section className="gp-camera-menu" aria-label={title} onWheel={(e) => e.stopPropagation()}>
          <header>
            {title}
            <small>{zh ? "实验" : "Beta"}</small>
          </header>
          <p>
            {zh
              ? "画面只在本机处理，不上传、不保存，也不会出现在作品里。"
              : "Processed on this device. No video is saved, uploaded or included in artwork."}
          </p>
          {unavailable ? (
            <p role="status">{unavailable}</p>
          ) : (
            <>
              <button type="button" aria-pressed={lens === "front"} onClick={() => choose("front")}>
                <UserFocus size={23} weight="light" />
                <span>
                  {zh ? "前置跟随" : "Follow me"}
                  <small>
                    {zh
                      ? "左右移动，光线和淡淡的剪影随你转动"
                      : "Move to steer the light and a soft silhouette."}
                  </small>
                </span>
              </button>
              <button type="button" aria-pressed={lens === "rear"} onClick={() => choose("rear")}>
                <Mountains size={23} weight="light" />
                <span>
                  {zh ? "后置透景" : "Look through"}
                  <small>
                    {zh ? "透过玻璃看后置镜头前的风景" : "See the rear camera view through the glass."}
                  </small>
                </span>
              </button>
              {error && <p role="alert">{messages[error][zh ? 0 : 1]}</p>}
            </>
          )}
        </section>
      )}
    </div>
  );
}
