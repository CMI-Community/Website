import { useEffect, useRef, type ImgHTMLAttributes } from "react";

type Target = HTMLImageElement | HTMLCanvasElement;
type Job = { node: Target; url: string; eviction?: number; release?: () => void };

const pending = new Set<Job>();
const jobs = new WeakMap<Element, Job>();
let observer: IntersectionObserver | undefined;
let active = 0;

function concurrency() {
  const device = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (device.connection?.saveData || (device.deviceMemory ?? 8) <= 4 || device.hardwareConcurrency <= 4) return 2;
  return matchMedia("(max-width: 840px), (pointer: coarse)").matches ? 3 : 5;
}

// Keep only a tile-sized backing store. Historical CDN images can be drawn
// without CORS because this presentation surface is never read or exported.
function paint(canvas: HTMLCanvasElement, image: HTMLImageElement) {
  const ratio = Math.min(2.5, window.devicePixelRatio);
  const width = Math.min(480, Math.ceil(canvas.clientWidth * ratio));
  const height = Math.min(600, Math.ceil(canvas.clientHeight * ratio));
  const scale = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const w = image.naturalWidth * scale;
  const h = image.naturalHeight * scale;
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) throw new Error("Preview surface unavailable");
  context.drawImage(image, (width - w) / 2, (height - h) / 2, w, h);
}

function start(job: Job) {
  const { node, url } = job;
  const image = node instanceof HTMLImageElement ? node : new Image();
  let loading = true;
  active++;
  function finish() {
    if (!loading) return;
    loading = false;
    clearTimeout(timer);
    active--;
    queueMicrotask(pump);
  }
  const release = () => {
    job.release = undefined;
    image.removeAttribute("src");
    if (node instanceof HTMLCanvasElement) node.width = node.height = 1;
    delete node.dataset.loaded;
    finish();
  };
  job.release = release;
  // A broken or stalled file must not block all subsequent tiles.
  const timer = window.setTimeout(() => {
    release();
    node.dataset.loaded = "error";
  }, 20000);
  image.decoding = "async";
  image.src = url;
  void image.decode().then(() => {
    if (!loading) return;
    if (node instanceof HTMLCanvasElement) {
      paint(node, image);
      image.removeAttribute("src");
    }
    node.dataset.loaded = "true";
  }).catch(() => {
    if (loading) node.dataset.loaded = "error";
  }).finally(finish);
}

function pump() {
  const limit = concurrency();
  for (const job of pending) {
    if (active >= limit) break;
    pending.delete(job);
    start(job);
  }
}

function observe(node: Target, url: string) {
  const job = { node, url } as Job;
  jobs.set(node, job);
  observer ??= new IntersectionObserver(entries => {
    for (const entry of entries) {
      const current = jobs.get(entry.target);
      if (!current) continue;
      window.clearTimeout(current.eviction);
      if (entry.isIntersecting) {
        if (!current.release) pending.add(current);
      } else {
        pending.delete(current);
        // A quick reversal should reuse the same image/decode. Bound retention
        // of in-flight requests more tightly, so new visible tiles get priority.
        if (current.release) {
          const delay = current.node.dataset.loaded === "true" ? 450 : 180;
          current.eviction = window.setTimeout(() => current.release?.(), delay);
        }
      }
    }
    pump();
  }, {
    rootMargin: "140px 80px",
    // Newer engines can prepare one extra tile across nested lane clips.
    scrollMargin: "60px 64px",
  } as IntersectionObserverInit);
  observer.observe(node);
  return () => {
    observer!.unobserve(node);
    jobs.delete(node);
    pending.delete(job);
    window.clearTimeout(job.eviction);
    job.release?.();
  };
}

type ImageProps = Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "loading"> & { src: string; alt: string };

export function ViewportImage({ src, ...props }: ImageProps) {
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => observe(ref.current!, src), [src]);
  return <img {...props} ref={ref} data-viewport-media="" decoding="async" />;
}

export function PosterPreview({ src }: { src: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => observe(ref.current!, src), [src]);
  return <canvas ref={ref} width={1} height={1} data-viewport-media="" aria-hidden="true" />;
}
