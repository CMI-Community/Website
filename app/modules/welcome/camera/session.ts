import { lightweight } from "./lightweight";
import type { LiveView, Reflection, ViewerReply } from "./viewer";

export type Lens = LiveView["kind"];
export type Fault = "permission" | "device" | "rear" | "vision" | "frame" | "ended";

type Inspect = (frame: ImageData) => Reflection;

// Start with the full local pipeline. A small, independent detector keeps
// tracking if the device cannot start it or the WASM download is slow.
function follow(
  video: HTMLVideoElement,
  signal: AbortSignal,
  show: (v: LiveView) => void,
  fail: (error: Fault) => void,
) {
  const sample = document.createElement("canvas");
  const ctx = sample.getContext("2d", { willReadFrequently: true });
  if (!ctx) return fail("frame");
  const full = new AbortController();
  let worker: Worker | undefined;
  let workerReady = false;
  let pageTracker: Inspect | undefined;
  let backup: Inspect | undefined;
  let backupFailed = false;
  let backupStarted = false;
  let timer = 0;
  let watchdog = 0;
  let sent = 0;
  let frameAt = performance.now();
  const fallbackTimer = window.setTimeout(prepareBackup, 1500);
  const fullTimeout = window.setTimeout(switchToBackup, 45000);

  function releaseFull() {
    window.clearTimeout(fullTimeout);
    window.clearTimeout(watchdog);
    worker?.terminate();
    worker = undefined;
    workerReady = false;
    pageTracker = undefined;
    full.abort();
  }
  signal.addEventListener(
    "abort",
    () => {
      releaseFull();
      window.clearTimeout(fallbackTimer);
      window.clearTimeout(timer);
      sample.width = sample.height = 0;
    },
    { once: true },
  );

  function schedule(delay = 0) {
    window.clearTimeout(timer);
    if (!signal.aborted) timer = window.setTimeout(next, delay);
  }
  function prepareBackup() {
    if (signal.aborted || backupStarted) return;
    backupStarted = true;
    const job = new AbortController();
    const cancel = () => job.abort();
    signal.addEventListener("abort", cancel, { once: true });
    const deadline = window.setTimeout(cancel, 15000);
    void lightweight(job.signal)
      .then((inspect) => {
        if (signal.aborted) return;
        backup = inspect;
        if (!workerReady && !pageTracker) schedule();
      })
      .catch(() => {
        backupFailed = true;
        if (full.signal.aborted && !signal.aborted) fail("vision");
      })
      .finally(() => {
        window.clearTimeout(deadline);
        signal.removeEventListener("abort", cancel);
      });
  }
  function switchToBackup() {
    if (signal.aborted || full.signal.aborted) return;
    releaseFull();
    if (backupFailed) return fail("vision");
    if (backup) schedule();
    else prepareBackup();
  }
  function display(view: Reflection, interval: number) {
    if (signal.aborted) return;
    show(view);
    schedule(Math.max(0, interval - (performance.now() - sent)));
  }
  function next() {
    if (signal.aborted) return;
    const w = video.videoWidth,
      h = video.videoHeight;
    if (video.readyState < 2 || !w || !h) {
      if (performance.now() - frameAt > 12000) return fail("frame");
      return schedule(100);
    }
    let frame: ImageData;
    try {
      // Never queue frames or put a front-facing photo on the page.
      const scale = Math.min(1, (workerReady ? 288 : 240) / Math.max(w, h));
      const width = Math.round(w * scale),
        height = Math.round(h * scale);
      if (sample.width !== width) sample.width = width;
      if (sample.height !== height) sample.height = height;
      ctx!.drawImage(video, 0, 0, width, height);
      frame = ctx!.getImageData(0, 0, width, height);
      ctx!.clearRect(0, 0, width, height);
      sent = frameAt = performance.now();
    } catch {
      return fail("frame");
    }
    try {
      if (workerReady && worker) {
        watchdog = window.setTimeout(switchToBackup, 5000);
        worker.postMessage({ pixels: frame.data, width: frame.width, height: frame.height }, [
          frame.data.buffer,
        ]);
      } else if (pageTracker) display(pageTracker(frame), 140);
      else if (backup) display(backup(frame), 100);
    } catch {
      if (full.signal.aborted) fail("vision");
      else switchToBackup();
    }
  }
  function begin() {
    window.clearTimeout(fallbackTimer);
    window.clearTimeout(fullTimeout);
    frameAt = performance.now();
    schedule();
  }
  // MediaPipe may work on a normal HTMLCanvasElement even when a worker
  // has no OffscreenCanvas or can't create a WebGL context there.
  function onPage() {
    worker?.terminate();
    worker = undefined;
    if (full.signal.aborted) return;
    void import("./vision")
      .then(({ vision }) => vision(() => document.createElement("canvas"), full.signal))
      .then((inspect) => {
        if (full.signal.aborted) return;
        pageTracker = inspect;
        begin();
      })
      .catch(switchToBackup);
  }
  if (typeof WebAssembly === "undefined") return switchToBackup();
  if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return onPage();
  try {
    const instance = new Worker("/welcome/vision/runtime/viewer-v2.js");
    worker = instance;
    instance.onerror = (event) => {
      event.preventDefault();
      if (worker === instance) switchToBackup();
    };
    instance.onmessageerror = switchToBackup;
    instance.onmessage = ({ data }: MessageEvent<ViewerReply>) => {
      if (worker !== instance || signal.aborted) return;
      window.clearTimeout(watchdog);
      if (data === "unsupported") return onPage();
      if (data === "failed") return switchToBackup();
      if (data === "ready") {
        workerReady = true;
        begin();
      } else display(data, 84);
    };
  } catch {
    onPage();
  }
}

export async function connect(
  lens: Lens,
  signal: AbortSignal,
  show: (value: LiveView) => void,
  fail: (error: Fault) => void,
) {
  const rear = lens === "rear";
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: {
        facingMode: rear ? { exact: "environment" } : { ideal: "user" },
        width: { ideal: rear ? 960 : 640 },
        height: { ideal: rear ? 720 : 480 },
        frameRate: { ideal: 24, max: 30 },
      },
    });
  } catch (error) {
    if (signal.aborted) return;
    const name = error instanceof DOMException ? error.name : "";
    if (name === "NotAllowedError" || name === "SecurityError") return fail("permission");
    return fail(rear && (name === "NotFoundError" || name === "OverconstrainedError") ? "rear" : "device");
  }
  // getUserMedia has no AbortSignal. A permission dialog may resolve
  // after the visitor has already left or selected the other lens.
  const release = () => stream.getTracks().forEach((track) => track.stop());
  if (signal.aborted) return release();
  const video = document.createElement("video");
  const detach = () => {
    release();
    video.pause();
    video.srcObject = null;
  };
  signal.addEventListener("abort", detach, { once: true });
  const track = stream.getVideoTracks()[0];
  if (!track || track.readyState !== "live") return fail("ended");
  const facing = track.getSettings().facingMode;
  if (rear && facing !== "environment") return fail("rear");
  if (!rear && facing === "environment") return fail("device");
  const ended = () => fail("ended");
  track.addEventListener("ended", ended, { signal });
  video.addEventListener("error", ended, { signal });
  video.defaultMuted = true;
  video.muted = true;
  video.autoplay = true;
  video.playsInline = true;
  video.disablePictureInPicture = true;
  video.srcObject = stream;
  const timeout = window.setTimeout(ended, 12000);
  signal.addEventListener("abort", () => window.clearTimeout(timeout), { once: true });
  try {
    await video.play();
    window.clearTimeout(timeout);
    if (signal.aborted) return;
    if (rear) show({ kind: "rear", video });
    else follow(video, signal, show, fail);
  } catch {
    if (!signal.aborted) fail(rear ? "device" : "frame");
  }
}
