import { apiRoot } from "./share";
export const offsite = () => location.protocol === "file:";
export async function api<T>(path: string, options?: RequestInit): Promise<T> {
  if (offsite()) throw new Error("请从本机官网预览打开共享功能。");
  const response = await fetch(apiRoot + path, {
    ...options,
    headers: { "X-Glass": "1", ...options?.headers },
    cache: "no-store",
    signal: options?.signal ?? AbortSignal.timeout(160000),
  });
  const result = (await response.json()) as T & { error?: { message?: string } };
  if (!response.ok) throw new Error(result.error?.message || "暂时无法完成，请稍后再试。");
  return result;
}
export async function upload<T>(
  route: "props" | "works",
  source: HTMLCanvasElement,
  details: Record<string, string>,
) {
  const canvas = document.createElement("canvas");
  canvas.width = route === "works" ? 750 : 320;
  canvas.height = route === "works" ? 500 : 256;
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const encoded = await new Response(
    new Blob([pixels]).stream().pipeThrough(new CompressionStream("deflate")),
  ).arrayBuffer();
  return api<T>(route, {
    method: "POST",
    body: encoded,
    headers: {
      "content-type": "application/octet-stream",
      "x-glass-meta": encodeURIComponent(JSON.stringify(details)),
    },
  });
}
export function errorText(e: unknown, zh: boolean) {
  if (e instanceof Error) {
    if (e.name === "TimeoutError")
      return zh ? "本次生成超时，试试减少道具数量。" : "Timed out. Try fewer items.";
    if (e.message.includes("已达上限")) return zh ? e.message : "Daily limit reached. Try again tomorrow.";
    if (e.message.includes("频繁")) return zh ? e.message : "Too many requests. Please try again later.";
    if (zh && /[一-龥]/.test(e.message)) return e.message;
  }
  return zh ? "没有完成，请检查网络后重试。" : "Could not complete this request. Please retry.";
}
