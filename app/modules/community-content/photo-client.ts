import { checkSource, fitPhoto, type Size } from "./photo-processing";

export type PreparedPhoto = Size & {
  blob: Blob;
  thumbnail: Blob;
  original: Size;
};
export const formatBytes = (bytes: number) =>
  bytes >= 1024 * 1024
    ? (bytes / 1024 / 1024).toFixed(1) + " MB"
    : Math.ceil(bytes / 1024) + " KB";

async function bitmap(file: File) {
  if (typeof createImageBitmap === "function") {
    try {
      const source = await createImageBitmap(file, {
        imageOrientation: "from-image",
      });
      return { source, release: () => source.close() };
    } catch {
      /* Safari may support an image via <img> only. */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const source = new Image();
    source.src = url;
    await source.decode();
    return {
      source,
      release: () => {
        source.src = "";
      },
    };
  } catch {
    throw new Error("无法解码，请检查文件是否完整。");
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function render<T>(
  file: File,
  signal: AbortSignal,
  task: (original: Size, encode: Parameters<typeof fitPhoto>[1]) => Promise<T>,
): Promise<T> {
  checkSource(file.size, file.type);
  signal.throwIfAborted();
  const { source, release } = await bitmap(file);
  const original = { width: source.width, height: source.height };
  const canvas = document.createElement("canvas");
  try {
    const encode = async ({ width, height }: Size, quality: number) => {
      signal.throwIfAborted();
      if (
        canvas.width !== width ||
        canvas.height !== height ||
        !canvas.dataset.ready
      ) {
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) throw new Error("无法创建画布，请释放内存后重试。");
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(source, 0, 0, width, height);
        canvas.dataset.ready = "1";
      }
      const exportAs = (type: string) =>
        new Promise<Blob>((resolve, reject) =>
          canvas.toBlob(
            (b) =>
              b ? resolve(b) : reject(new Error("无法压缩此分辨率的图片。")),
            type,
            quality / 100,
          ),
        );
      const blob = await exportAs("image/webp");
      // Some browsers silently fall back to PNG. Use JPEG for opaque camera inputs.
      return blob.type === "image/png" && file.type === "image/jpeg"
        ? exportAs("image/jpeg")
        : blob;
    };
    return await task(original, encode);
  } finally {
    canvas.width = canvas.height = 0;
    release();
  }
}

export function preparePreview(file: File, signal: AbortSignal) {
  return render(
    file,
    signal,
    async (original, encode) => (await fitPhoto(original, encode, true)).blob,
  );
}

export function preparePhoto(
  file: File,
  signal: AbortSignal,
  thumbnail: Blob,
): Promise<PreparedPhoto> {
  return render(file, signal, async (original, encode) => {
    // Re-render from pixels to normalize orientation and strip camera location metadata.
    let dimensions = original;
    for (;;) {
      try {
        const image = await fitPhoto(dimensions, encode);
        return { ...image, thumbnail, original };
      } catch (error) {
        signal.throwIfAborted();
        // Mobile browsers can cap canvas dimensions below the server's pixel limit.
        if (dimensions.width * dimensions.height < 4_000_000) throw error;
        dimensions = {
          width: Math.max(1, Math.round(dimensions.width * 0.7)),
          height: Math.max(1, Math.round(dimensions.height * 0.7)),
        };
      }
    }
  });
}
