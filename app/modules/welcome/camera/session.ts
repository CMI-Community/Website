import type { LiveView, ViewerReply } from "./viewer";

export type Lens = LiveView["kind"];
export type Fault = "permission" | "device" | "rear" | "vision" | "ended";

function follow(
  video: HTMLVideoElement,
  signal: AbortSignal,
  show: (v: LiveView) => void,
  fail: (error: Fault) => void,
) {
  const worker = new Worker("/welcome/vision/runtime/viewer.js");
  const sample = document.createElement("canvas");
  let timer = 0;
  let timeout = 0;
  let sent = 0;
  function stop() {
    worker.terminate();
    window.clearTimeout(timer);
    window.clearTimeout(timeout);
    sample.width = sample.height = 0;
  }
  signal.addEventListener("abort", stop, { once: true });
  const ctx = sample.getContext("2d", { willReadFrequently: true });
  if (!ctx) return fail("vision");
  const stalled = () => fail("vision");
  timeout = window.setTimeout(stalled, 45000);
  function next() {
    if (signal.aborted) return;
    const w = video.videoWidth,
      h = video.videoHeight;
    if (video.readyState < 2 || !w || !h) {
      timer = window.setTimeout(next, 100);
      return;
    }
    try {
      // One small frame in flight. Never queue full camera frames while
      // inference is busy or draw the sensor into a visible canvas.
      const scale = Math.min(1, 288 / Math.max(w, h));
      const width = Math.round(w * scale),
        height = Math.round(h * scale);
      if (sample.width !== width) sample.width = width;
      if (sample.height !== height) sample.height = height;
      ctx!.drawImage(video, 0, 0, width, height);
      const frame = ctx!.getImageData(0, 0, width, height);
      ctx!.clearRect(0, 0, width, height);
      sent = performance.now();
      worker.postMessage(frame, [frame.data.buffer]);
    } catch {
      stalled();
    }
  }
  worker.onerror = stalled;
  worker.onmessageerror = stalled;
  worker.onmessage = ({ data }: MessageEvent<ViewerReply>) => {
    if (signal.aborted) return;
    window.clearTimeout(timeout);
    if (data === "failed") return stalled();
    timeout = window.setTimeout(stalled, 6000);
    if (data !== "ready") show(data);
    timer = window.setTimeout(next, Math.max(0, 84 - (performance.now() - sent)));
  };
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
  video.muted = true;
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
    if (!signal.aborted) fail(rear ? "device" : "vision");
  }
}
