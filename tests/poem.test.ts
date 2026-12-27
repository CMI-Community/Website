import { describe, expect, it, vi } from "vitest";
import { followTilt, gravity, lightFromTilt } from "../app/modules/welcome/glass/tilt";
import { cx, cy, faces, headAt, outfit, collections } from "../app/modules/welcome/poem/objects";
import { currentEdits } from "../app/modules/welcome/poem/draft";
import { tipWidth, wornMasks } from "../app/modules/welcome/poem/marks";
import { transport } from "../app/modules/welcome/poem/tide";
import { readFileSync, existsSync } from "node:fs";

describe("Glass poem", () => {
  it("maps tilt to a bounded light, including rotated and nearly upright screens", () => {
    const flat = gravity(0, 0, 0);
    expect(lightFromTilt(flat, gravity(0.1, 0.1, 0)).x).toBe(0);
    expect(lightFromTilt(flat, gravity(0, 12, 0)).x).toBeGreaterThan(0.55);
    expect(lightFromTilt(flat, gravity(0, -35, 0)).x).toBe(-0.94);
    for (const angle of [90, 270]) {
      const moved = lightFromTilt(gravity(0, 0, angle), gravity(12, 0, angle));
      expect(moved.x * (angle === 90 ? 1 : -1)).toBeGreaterThan(0.55);
      expect(Math.abs(moved.y)).toBe(0);
    }
    expect(lightFromTilt(gravity(83, 0, 0), gravity(96, 0, 0)).y).toBeLessThan(-0.6);
  });
  it("requests motion in a gesture, resets after rotation and stops sensors when hidden or disabled", async () => {
    const permission = vi.fn().mockResolvedValueOnce("denied").mockResolvedValue("granted");
    const device = Object.assign(new EventTarget(), {
      DeviceOrientationEvent: { requestPermission: permission },
      isSecureContext: true,
      ontouchstart: null,
      clearTimeout,
      setTimeout,
    });
    const orientation = { angle: 0 };
    const notify = vi.fn(),
      aim = vi.fn();
    const move = (gamma: number) =>
      device.dispatchEvent(Object.assign(new Event("deviceorientation"), { beta: 0, gamma }));
    vi.stubGlobal("window", device);
    vi.stubGlobal("navigator", { maxTouchPoints: 0 });
    vi.stubGlobal("screen", { orientation });
    const tilt = followTilt(notify, aim)!;
    try {
      tilt.sync(true);
      expect(permission).not.toHaveBeenCalled();
      await tilt.toggle();
      expect(notify).toHaveBeenLastCalledWith("denied");
      const grant = tilt.toggle();
      expect(permission).toHaveBeenCalledTimes(2);
      await grant;
      move(4);
      expect(notify).toHaveBeenLastCalledWith("on");
      expect(aim).toHaveBeenLastCalledWith(0, 0);
      move(18);
      expect(aim.mock.lastCall![0]).toBeGreaterThan(0.5);
      orientation.angle = 90;
      move(19);
      expect(aim).toHaveBeenLastCalledWith(0, 0);
      tilt.sync(false);
      aim.mockClear();
      move(7);
      expect(aim).not.toHaveBeenCalled();
      tilt.sync(true);
      move(23);
      expect(aim).toHaveBeenLastCalledWith(0, 0);
      await tilt.toggle();
      expect(notify).toHaveBeenLastCalledWith("off");
      aim.mockClear();
      move(9);
      expect(aim).not.toHaveBeenCalled();
    } finally {
      tilt.destroy();
      vi.unstubAllGlobals();
    }
  });
  it("keeps all 67 original lines, including the question and the closing couplet", () => {
    const lines = readFileSync("app/modules/welcome/poem/poem.txt", "utf8").trim().split("\n");
    expect(lines).toHaveLength(67);
    expect(lines[26]).toBe("人是什么？");
    expect(lines.slice(-2)).toEqual(["空无，", "正是一切意义的发源之地。"]);
  });
  it("keeps each face behind its own glass while accessories can coexist", () => {
    expect(cx.map((x) => headAt({ x, y: cy }))).toEqual([0, 1, 2]);
    expect(headAt({ x: cx[1], y: 310 })).toBe(-1);
    const first = { type: "wear" as const, item: faces[0], head: 1 };
    const both = [first, { ...first, head: 0 }, { ...first, item: collections[0].items[1] }];
    expect(outfit([...both, { ...first, item: faces[3] }])).toHaveLength(3);
    expect(outfit([...both, { ...first, remove: true }])).toHaveLength(2);
    for (const group of collections)
      for (const item of group.items)
        expect(existsSync("public/welcome/props/" + item.id + ".webp")).toBe(true);
  });
  it("retains wipes in the correct order when flattening a saved draft", () => {
    const left = { type: "wear" as const, item: faces[0], head: 0 };
    const right = { type: "wear" as const, item: faces[2], head: 2 };
    const wipe = {
      type: "wipe" as const,
      path: [
        { x: 265, y: 122 },
        { x: 265, y: 194 },
      ],
    };
    const stroke = {
      type: "pen" as const,
      path: [{ x: 255, y: 132, pressure: 0.7 }],
      color: "#ffffff",
      width: 7,
    };
    const clean = currentEdits([{ type: "style", fits: [left, right] }, wipe, stroke]);
    expect(clean).toEqual([left, right, wipe, stroke]);
    expect(wornMasks(clean).get(left)).toEqual([wipe]);
    const replacement = { ...left, item: faces[1] };
    const replaced = currentEdits([...clean, replacement]);
    expect(replaced).toEqual([right, wipe, stroke, replacement]);
    expect(wornMasks(replaced).has(replacement)).toBe(false);
    expect(currentEdits([...replaced, { type: "clear" }])).toEqual([]);
  });
  it("responds to pen pressure while preserving a steady mouse and finger width", () => {
    const p = { x: 30, y: 20 };
    expect(tipWidth(p, 7)).toBe(7);
    expect(tipWidth({ ...p, pressure: 0.12 }, 7)).toBeLessThan(tipWidth({ ...p, pressure: 0.91 }, 7));
    expect(tipWidth(p, 7, true)).toBeGreaterThan(tipWidth(p, 7));
  });
  it("spreads without losing mass or passing a dry boundary", () => {
    const cells = new Uint8Array(112 * 112).fill(1);
    for (let i = 0; i < 112; i++) cells[i * 112 + 68] = 0;
    const liquid = transport(cells, 0.73);
    const mass = () => liquid.density.reduce((sum, c) => sum + c, 0);
    const start = mass();
    const isolated = () => liquid.density.reduce((sum, c, i) => (i % 112 > 68 ? sum + c : sum), 0);
    const before = isolated();
    expect(before).toBe(0);
    const peak = Math.max(...liquid.density);
    for (let i = 0; i < 216; i++) liquid.advance(i);
    expect(Math.min(...liquid.density)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...liquid.density)).toBeLessThan(peak * 0.45);
    expect(mass()).toBeCloseTo(start, 2);
    expect(isolated()).toBeCloseTo(before, 3);
  });
});
