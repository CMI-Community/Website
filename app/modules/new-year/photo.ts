// Upload a fresh JPEG without the camera metadata. Encode the common case
// once and use the measured size to pick a smaller resolution on noisy photos.
export const photoBytes = 500_000;
// WebKit can add its own EXIF block to a canvas JPEG. Strip APP1 on the
// client as well as validating the image again at upload time.
async function removeExif(blob: Blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const parts: Blob[] = [];
  let start = 0;
  for (let pos = 2; pos + 4 < bytes.length && bytes[pos] === 255; ) {
    const marker = bytes[pos + 1];
    if (marker === 0xda || marker === 0xd9) break;
    const size = (bytes[pos + 2] << 8) + bytes[pos + 3];
    const end = pos + 2 + size;
    if (size < 2 || end > bytes.length) throw Error("JPEG");
    if (marker === 0xe1) {
      parts.push(blob.slice(start, pos));
      start = end;
    }
    pos = end;
  }
  return start ? new Blob([...parts, blob.slice(start)], { type: blob.type }) : blob;
}
export async function compactJpeg(image: HTMLImageElement | HTMLCanvasElement, archive = false) {
  const width = image instanceof HTMLImageElement ? image.naturalWidth : image.width;
  const height = image instanceof HTMLImageElement ? image.naturalHeight : image.height;
  if (!width || !height || width * height > 65_000_000) throw Error("照片尺寸过大。");
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) throw Error("无法处理照片。");
  const side = Math.max(width, height);
  let size = Math.min(side, archive ? 2560 : 1600);
  try {
    for (const quality of [archive ? 0.85 : 0.82, 0.78, 0.71, 0.65]) {
      canvas.width = Math.max(1, Math.round((width * size) / side));
      canvas.height = Math.max(1, Math.round((height * size) / side));
      ctx.fillStyle = "#fffbef";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      if (!blob) break;
      if (blob.size <= photoBytes) return removeExif(blob);
      size = Math.max(
        1,
        Math.floor(size * Math.min(0.97, Math.sqrt(photoBytes / blob.size) * (quality > 0.8 ? 1.05 : 0.91))),
      );
    }
    throw Error("无法压缩，请换一张照片。");
  } finally {
    canvas.width = canvas.height = 0;
  }
}

// Re-encode a browser-decoded still onto an opaque canvas, dropping the original metadata.
export async function resizePhoto(file: File, archive = false) {
  if (file.size > 30 * 1024 * 1024 || !/^image\/(jpeg|png|webp|heic|heif|avif)$/i.test(file.type))
    throw Error("请选 30 MB 内的照片。 · Choose a photo under 30 MB.");
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    return await compactJpeg(image, archive);
  } catch {
    throw Error("无法处理这张照片，请换一张 JPG 或截图。 · Try a JPG or a screenshot.");
  } finally {
    URL.revokeObjectURL(image.src);
  }
}
