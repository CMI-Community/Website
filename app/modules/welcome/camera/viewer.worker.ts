import { vision } from "./vision";
import type { ViewerReply } from "./viewer";

// Only send primitive messages or a small single-channel mask. Avoid
// transferring ImageData itself, which is unreliable across WebKit builds.
const send = (reply: ViewerReply) => self.postMessage(reply);

async function start() {
  if (typeof OffscreenCanvas === "undefined") return send("unsupported");
  const canvas = new OffscreenCanvas(1, 1);
  const gl = canvas.getContext("webgl2");
  if (!gl?.getContextAttributes()) return send("unsupported");
  let first = true;
  const process = await vision(() => {
    if (first) {
      first = false;
      return canvas;
    }
    return new OffscreenCanvas(1, 1);
  });
  self.onmessage = ({
    data,
  }: MessageEvent<{ pixels: Uint8ClampedArray<ArrayBuffer>; width: number; height: number }>) => {
    try {
      send(process(new ImageData(data.pixels, data.width, data.height)));
    } catch {
      send("failed");
    }
  };
  send("ready");
}
void start().catch(() => send("failed"));
