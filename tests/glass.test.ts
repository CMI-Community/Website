import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { readMesh } from "../app/modules/welcome/glass/render";
import { glass, vertex, table, surface, glint } from "../app/modules/welcome/glass/optics";

const read = () => new Uint8Array(gunzipSync(readFileSync("public/welcome/glass/cmi-v1.bin"))).buffer;

describe("CMI glass", () => {
  it("retains the front silhouette and equal head heights regardless of the light", () => {
    const { vertices } = readMesh(read());
    const ys: number[][] = [[], [], []];
    const ids = new Set<number>();
    for (let i = 0; i < vertices.length; i += 7) {
      const part = vertices[i + 6];
      ids.add(part);
      if (part < 3) ys[part].push(vertices[i + 1]);
    }
    expect(ids.size).toBe(12);
    const centres = ys.map((v) => (Math.max(...v) + Math.min(...v)) / 2);
    expect(Math.max(...centres) - Math.min(...centres)).toBeLessThan(0.5);
    expect(vertex).not.toMatch(/pointer|pose|time/);
  });
  it("centres the diamond and three evenly spaced heads between matching shoulders", () => {
    const { vertices } = readMesh(read());
    const groups = Array.from({ length: 12 }, () => ({ x: [] as number[], y: [] as number[] }));
    for (let i = 0; i < vertices.length; i += 7) {
      const group = groups[vertices[i + 6]];
      group.x.push(vertices[i]);
      group.y.push(vertices[i + 1]);
    }
    const width = (i: number) => Math.max(...groups[i].x) - Math.min(...groups[i].x);
    const centre = (i: number) => (Math.max(...groups[i].x) + Math.min(...groups[i].x)) / 2;
    const left = Math.min(...groups[3].x);
    const right = Math.max(...groups[10].x);
    const axis = (left + right) / 2;
    for (const x of [axis, centre(1), centre(7), (centre(0) + centre(2)) / 2]) {
      expect(Math.abs(x)).toBeLessThan(0.06);
    }
    expect(Math.abs(width(0) - width(2))).toBeLessThan(0.06);
    expect(Math.abs(width(1) - width(2))).toBeLessThan(0.06);
    const shoulders = [3, 6, 8, 10].map((i) => Math.max(...groups[i].y));
    const baseline = [4, 7, 11].map((i) => Math.min(...groups[i].y));
    for (const line of [shoulders, baseline]) {
      expect(Math.max(...line) - Math.min(...line)).toBeLessThan(0.1);
    }
  });
  it("has a corresponding back for every face, with opposite winding", () => {
    const { vertices, indices } = readMesh(read());
    const half = indices.length / 2,
      nv = vertices.length / 14;
    expect(nv).toBeGreaterThan(0);
    const valid = indices.subarray(0, half).every((a, i) => {
      const mirror = indices[half + i + 2 - (i % 3) * 2];
      return a < nv && mirror === a + nv && vertices[7 * a + 2] === -vertices[7 * mirror + 2];
    });
    expect(valid).toBe(true);
  });
  it("uses the same colourless material for all solids", () => {
    // Part numbers only disambiguate the ray exit where two pieces meet.
    // In particular, no segment can select its own dye or absorption.
    expect(glass).not.toMatch(/palette|tint|absorption|\[part\]/i);
    expect(glass).toContain("float(part+1)");
    expect(glass).toContain("finalColor-through*ground");
  });
  it("samples a single moving plane after refraction without animating the mask or paper", () => {
    expect(glass).toContain("currentAt(target,time)");
    expect(glass).not.toMatch(/currentAt\(.*part/);
    for (const shader of [vertex, surface, table, glint]) {
      expect(shader).not.toMatch(/currentAt|uniform float time/);
    }
  });
  it("rejects a truncated mesh before attempting to draw it", () => {
    expect(() => readMesh(read().slice(0, 64))).toThrow(/Invalid CMI mesh/);
  });
});
