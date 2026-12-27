import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { UserFocus, Mountains } from "@phosphor-icons/react/ssr";
import { photograph, type Photos } from "./photo";
import { PhotoReview } from "./PhotoReview";
import type { mount } from "../glass/mount";
import { connect, type Fault, type Lens } from "./session";
import "./camera.css";

const messages: Record<Fault, [string, string]> = {
  permission: [
    "未获得相机权限，仍可按快门保存当前画面。",
    "Camera permission is off. You can still capture the scene.",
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
  host,
  reader,
  cameraAvailable,
  done,
}: {
  zh: boolean;
  controller: RefObject<ReturnType<typeof mount> | null>;
  host: HTMLDivElement;
  reader: RefObject<HTMLDivElement | null>;
  cameraAvailable: boolean;
  done: () => void;
}) {
  const [shot, setShot] = useState<{ exposure: Promise<Photos>; lens?: Lens }>();
  const shutter = useRef<HTMLButtonElement>(null);
  const [lens, setLens] = useState<Lens>();
  const [active, setActive] = useState<"full" | "light">();
  const [error, setError] = useState<Fault>();
  const current = useRef<AbortController | null>(null);
  function stop(fault?: Fault) {
    current.current?.abort();
    current.current = null;
    setLens(undefined);
    setActive(undefined);
    setError(fault);
  }

  useLayoutEffect(() => () => current.current?.abort(), []);
  useLayoutEffect(() => {
    if (!shot) {
      shutter.current?.focus({ preventScroll: true });
      return;
    }
    const glass = controller.current;
    glass?.holdPhoto(true);
    return () => glass?.holdPhoto(false);
  }, [shot, controller]);
  useLayoutEffect(() => {
    if (!cameraAvailable && current.current) stop("device");
  }, [cameraAvailable]);

  function choose(kind: Lens) {
    stop();
    const glass = controller.current;
    if (!glass || !cameraAvailable || document.hidden) return;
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

  const unavailable = !cameraAvailable || !window.isSecureContext || !navigator.mediaDevices?.getUserMedia;
  function snap() {
    if (!reader.current || shot || (lens && !active)) return;
    const exposure = photograph(host, reader.current, cameraAvailable ? controller.current : null);
    stop();
    setShot({ exposure, lens });
  }
  const hint = error
    ? messages[error][zh ? 0 : 1]
    : unavailable
      ? zh
        ? "镜头不可用，仍可拍下当前画面"
        : "Camera unavailable. You can still capture the scene."
      : lens === "front"
        ? zh
          ? "只记录光影和剪影 · 再点前置关闭"
          : "Light and silhouette only. Tap again to stop."
        : lens === "rear"
          ? zh
            ? "只记录玻璃里的景色 · 再点后置关闭"
            : "Only the view in the glass. Tap again to stop."
          : zh
            ? "按快门定格画面 · 镜头仅在本机处理"
            : "Capture the scene. Cameras stay on this device.";
  const take = zh ? "按快门拍照" : "Take photo";
  function option(kind: Lens) {
    const selected = lens === kind;
    const front = kind === "front";
    const label =
      selected && !active
        ? zh
          ? "开启中…"
          : "Starting…"
        : front
          ? active === "light"
            ? zh
              ? "轻量跟随"
              : "Lite mode"
            : zh
              ? "前置跟随"
              : "Front"
          : zh
            ? "后置透景"
            : "Rear";
    return (
      <button
        type="button"
        className="gp-lens"
        data-lens={kind}
        aria-pressed={selected}
        disabled={unavailable}
        data-live={selected && active ? true : undefined}
        data-tracking={front && selected ? active : undefined}
        onClick={() => (selected ? stop() : choose(kind))}
      >
        {front ? <UserFocus size={21} /> : <Mountains size={21} />}
        {label}
      </button>
    );
  }
  return (
    <div className="gp-camera" role="group" aria-label={zh ? "拍照模式" : "Photo mode"}>
      {option("front")}
      <button
        type="button"
        className="gp-shutter"
        ref={shutter}
        onClick={snap}
        title={take}
        aria-label={take}
        disabled={Boolean(lens && !active) || !!shot}
      />
      {option("rear")}
      <span className="gp-photo-note" role={error ? "alert" : "status"}>
        {hint}
      </span>
      {shot && (
        <PhotoReview
          zh={zh}
          exposure={shot.exposure}
          done={done}
          retake={() => {
            setShot(undefined);
            if (shot.lens && !unavailable) choose(shot.lens);
          }}
        />
      )}
    </div>
  );
}
