import { test, expect } from "vitest";
import { randomBytes } from "node:crypto";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import {
  PHOTO_LIMIT,
  SOURCE_BYTES,
  PHOTO_BYTES,
  PREVIEW_BYTES,
  checkSource,
  fitPhoto,
  runQueue,
} from "../app/modules/community-content/photo-processing";
import { prepareFiles } from "../scripts/photo-client.mjs";

test("30 MiB inclusive, non-photos and empty files are rejected", () => {
  expect(() => checkSource(30 * 1024 * 1024, "image/jpeg")).not.toThrow();
  expect(() => checkSource(SOURCE_BYTES + 1, "image/jpeg")).toThrow("30 MB");
  expect(() => checkSource(0, "image/png")).toThrow();
  expect(() => checkSource(200, "image/svg+xml")).toThrow();
});
test("compressor keeps dimensions where possible and searches quality before scaling", async () => {
  const make = (size: number) => new Blob([new Uint8Array(size)]);
  const original = { width: 2048, height: 1024 };
  const image = await fitPhoto(original, async (_size, q) =>
    make(900000 + (q - 80) * 10000),
  );
  expect(image.blob.size).toBe(PHOTO_BYTES);
  expect(image.width).toBe(2048);
  const resized = await fitPhoto(original, async ({ width, height }) =>
    make(width * height),
  );
  expect(resized.width).toBeLessThan(2048);
  expect(Math.abs(resized.width / 2 - resized.height)).toBeLessThanOrEqual(1);
  expect(resized.blob.size).toBeLessThanOrEqual(PHOTO_BYTES);
});
test("50 images complete with no more than three transfers in flight", async () => {
  const done = new Set<number>();
  let active = 0,
    max = 0;
  expect(PHOTO_LIMIT).toBe(50);
  await runQueue(
    Array.from({ length: 50 }, (_, i) => i),
    3,
    async (i) => {
      max = Math.max(max, ++active);
      await Promise.resolve();
      done.add(i);
      active--;
    },
  );
  expect(max).toBe(3);
  expect(done.size).toBe(50);
});
test("external uploader decodes a 30 MiB file, reorients and bounds both variants", async () => {
  const dir = await mkdtemp(join(tmpdir(), "cmi-photo-"));
  try {
    const file = join(dir, "test.png");
    const img = await sharp(randomBytes(2304 * 1664 * 3), {
      raw: { width: 2304, height: 1664, channels: 3 },
    })
      .png()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    expect(img.byteLength).toBeGreaterThan(10 * 1024 * 1024);
    // Padding after IEND exercises the exact file limit without committing a binary fixture.
    await writeFile(
      file,
      Buffer.concat([img, Buffer.alloc(SOURCE_BYTES - img.byteLength)]),
    );
    const form = await prepareFiles(file, { alt: "synthetic" });
    for (const name of ["file", "thumbnail"]) {
      const blob = form.get(name) as File;
      expect(blob.size).toBeLessThanOrEqual(
        name === "file" ? PHOTO_BYTES : PREVIEW_BYTES,
      );
      const info = await sharp(await blob.arrayBuffer()).metadata();
      expect(info.format).toBe("webp");
      expect(info.height).toBeGreaterThan(info.width);
      expect(info.width / info.height).toBeCloseTo(1664 / 2304, 2);
      expect(info.exif).toBeUndefined();
      if (name === "thumbnail") expect(info.height).toBeLessThanOrEqual(480);
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 30000);
