import { describe, expect, it, vi } from "vitest";
import { columns, rows, primary, direction, silhouette } from "../app/modules/welcome/camera/viewer";
import { readFileSync } from "node:fs";
import { faceFinder, outline } from "../app/modules/welcome/camera/lightweight";
import { connect } from "../app/modules/welcome/camera/session";

const head = { x: 0.3, y: 0.4, width: 0.24, score: 0.85 };
describe("Local glass camera", () => {
  it("prefers a nearby viewer and resists switching between similarly sized faces", () => {
    const friend = { ...head, x: 0.75, width: 0.26 };
    expect(primary([head, friend])).toBe(friend);
    expect(primary([friend, head], head)).toBe(head);
    const closer = { ...friend, width: 0.5 };
    expect(primary([head, closer], head)).toBe(closer);
    expect(primary([], head)).toBeUndefined();
  });
  it("reflects the viewer across the display without moving the geometry", () => {
    expect(direction(head).x).toBeCloseTo(0.65);
    expect(direction({ ...head, x: 0.7 }).x).toBeCloseTo(-0.65);
    expect(direction({ ...head, x: 0, y: 1 })).toEqual({ x: 1, y: -1 });
    expect(direction()).toEqual({ x: 0, y: 0 });
  });
  it("reduces coverage to one soft channel around the selected head", () => {
    const data = new Float32Array(256 * 256).fill(1);
    const mask = silhouette(data, 256, 256, head, 1);
    expect(mask.byteLength).toBe(columns * rows);
    expect(mask[18 * columns + 19]).toBeGreaterThan(220);
    expect(mask[18 * columns + 50]).toBe(0);
    expect(mask.some((n) => n > 0 && n < 220)).toBe(true);
    expect(silhouette(data.fill(0), 256, 256, head, 1).every((n) => n === 0)).toBe(true);
  });
  it("loads the bundled CPU cascade, rejects a missing model and leaves a blank image empty", () => {
    const data = readFileSync("public/welcome/vision/facefinder-2013.bin");
    const find = faceFinder(new Uint8Array(data).buffer);
    expect(
      find({ width: 160, height: 120, data: new Uint8ClampedArray(160 * 120 * 4) } as ImageData),
    ).toEqual([]);
    expect(() => faceFinder(new ArrayBuffer(32))).toThrow("Invalid facefinder model");
  });
  it("uses only the tracked position and size for the lightweight mask", () => {
    const left = outline(head, 4 / 3);
    const right = outline({ ...head, x: 0.7 }, 4 / 3);
    expect(left.byteLength).toBe(columns * rows);
    expect(left[19 * columns + 19]).toBeGreaterThan(160);
    expect(right[19 * columns + 19]).toBe(0);
    expect(right[19 * columns + 44]).toBe(left[19 * columns + 19]);
    expect(outline(undefined, 1).every((n) => n === 0)).toBe(true);
  });
  it("stops all late tracks even if a permission prompt resolves after close", async () => {
    const tracks = [{ stop: vi.fn() }, { stop: vi.fn() }];
    const media = vi.fn(async () => ({ getTracks: () => tracks }));
    vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: media } });
    try {
      const abort = new AbortController(),
        update = vi.fn(),
        fail = vi.fn();
      const pending = connect("rear", abort.signal, update, fail);
      abort.abort();
      await pending;
      expect(media).toHaveBeenCalledWith(
        expect.objectContaining({
          audio: false,
          video: expect.objectContaining({ facingMode: { exact: "environment" } }),
        }),
      );
      for (const t of tracks) expect(t.stop).toHaveBeenCalledOnce();
      expect(update).not.toHaveBeenCalled();
      expect(fail).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
