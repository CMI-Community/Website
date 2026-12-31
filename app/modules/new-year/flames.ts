// A tile of smooth turbulence is sampled in rising layers at different speeds.
// Compute the tile only once. Visible campfires share it, but have separate clocks.
let tile: Float32Array | undefined;
function turbulence() {
  if (tile) return tile;
  const data = new Float32Array(256 * 256);
  let seed = 2307;
  function random() {
    seed = (seed * 16807) % 2147483647;
    return seed / 1073741824 - 1;
  }
  const ease = (x: number) => x * x * (3 - 2 * x);
  for (let size = 32; size >= 2; size /= 2) {
    const n = 256 / size,
      grid = Float32Array.from({ length: n * n }, random);
    for (let y = 0; y < 256; y++) {
      const a = Math.floor(y / size) * n,
        b = (a + n) % (n * n),
        v = ease((y % size) / size);
      for (let x = 0; x < 256; x++) {
        const i = Math.floor(x / size),
          j = (i + 1) % n,
          u = ease((x % size) / size);
        data[y * 256 + x] +=
          ((grid[a + i] * (1 - u) + grid[a + j] * u) * (1 - v) +
            (grid[b + i] * (1 - u) + grid[b + j] * u) * v) *
          Math.pow(size / 32, 0.72);
      }
    }
  }
  tile = data;
  return data;
}
const heatStops = [
  [0, 155, 25, 8, 0],
  [24, 216, 42, 5, 56],
  [49, 247, 61, 4, 171],
  [75, 255, 90, 5, 230],
  [104, 255, 140, 9, 255],
  [150, 255, 200, 39, 255],
  [195, 255, 238, 128, 255],
  [255, 255, 255, 222, 255],
];
function palette() {
  const out = new Uint8ClampedArray(1024);
  for (let i = 1; i < heatStops.length; i++) {
    const a = heatStops[i - 1],
      b = heatStops[i];
    for (let h = a[0]; h <= b[0]; h++)
      for (let j = 0; j < 4; j++)
        out[h * 4 + j] = a[j + 1] + ((b[j + 1] - a[j + 1]) * (h - a[0])) / (b[0] - a[0]);
  }
  return out;
}
type Paint = CanvasRenderingContext2D;
function bloom(g: Paint, x: number, y: number, r: number, color: string) {
  const light = g.createRadialGradient(x, y, 0, x, y, r);
  light.addColorStop(0, color);
  light.addColorStop(1, "#f9560000");
  g.fillStyle = light;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
}
function wood(g: Paint, x: number, y: number, len: number, angle: number, n: number, t: number) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  const bark = g.createLinearGradient(0, -16, 0, 19);
  bark.addColorStop(0, "#ffa138");
  bark.addColorStop(0.1, "#a5451c");
  bark.addColorStop(0.22, "#70241c");
  bark.addColorStop(0.65, "#331523");
  bark.addColorStop(1, "#140f20");
  g.fillStyle = bark;
  g.beginPath();
  g.moveTo(0, -15);
  g.lineTo(len * 0.23, -17);
  g.lineTo(len * 0.6, -15);
  g.lineTo(len, -19);
  g.lineTo(len, 14);
  g.lineTo(len * 0.45, 19);
  g.lineTo(0, 16);
  g.fill();
  g.lineCap = "round";
  for (let k = 0; k < 28; k++) {
    const a = (k * 79 + n * 11) % (len - 42),
      b = -13 + ((k * 51 + n) % 27);
    g.beginPath();
    g.moveTo(a, b);
    g.lineTo(a + 6 + (k % 8), b - 2);
    g.lineTo(a + 17 + (k % 21), b - 1);
    g.strokeStyle = k % 3 ? "#190f1cbf" : "rgba(255,105,17," + (0.46 + 0.3 * Math.sin(3 * t + k)) + ")";
    g.lineWidth = (k % 4) + 1;
    g.stroke();
  }
  const edge = g.createLinearGradient(0, -18, 1, 16);
  edge.addColorStop(0, "#ed7827");
  edge.addColorStop(0.47, "#80301e");
  edge.addColorStop(1, "#371222");
  for (let i = 0; i < 4; i++) {
    g.beginPath();
    g.ellipse(0, 0, 13 - i * 3.2, 17 - i * 4.4, 0, 0, Math.PI * 2);
    g.strokeStyle = i ? "#361521" : "#261222";
    g.lineWidth = i ? 1.5 : 3;
    if (!i) {
      g.fillStyle = edge;
      g.fill();
    }
    g.stroke();
  }
  g.restore();
}
export function createFire(g: Paint) {
  const sheet = document.createElement("canvas"),
    w = 192,
    h = 208;
  sheet.width = w;
  sheet.height = h;
  const ink = sheet.getContext("2d")!,
    pixels = ink.createImageData(w, h),
    p = pixels.data;
  const wind = turbulence(),
    heat = palette();
  const sample = (x: number, y: number) => wind[((y & 255) << 8) + (x & 255)];
  let count: number | undefined,
    drop = -10;
  return function paint(t: number, strength = 1, sticks = 0) {
    if (count !== undefined && sticks > count) drop = t;
    count = sticks;
    g.clearRect(0, 0, 640, 540);
    const pulse = 0.6 * Math.sin(t * 6.27) + 0.23 * Math.sin(t * 11.5 + 1) + 0.17 * Math.cos(t * 17);
    g.globalAlpha = strength;
    bloom(g, 318, 345, 301 + 19 * pulse, "#ff63149c");
    g.save();
    g.translate(320, 449);
    g.scale(1, 0.29);
    bloom(g, 0, 0, 290, "#fc6510b8");
    g.restore();
    g.globalAlpha = 1;
    for (let i = 0; i < 60; i++) {
      const x = 318 + Math.sin(i * 1.11) * (128 + (i % 35)),
        y = 440 + Math.cos(i * 2.11) * 42;
      g.fillStyle = i % 4 ? "#221526" : "#9c3722";
      g.beginPath();
      g.ellipse(x, y, 4 + (i % 11), 2 + (i % 5), i * 0.74, 0, 7);
      g.fill();
      g.fillStyle = i % 4 ? "#a6401c" : "#ffb143";
      g.fillRect(x - 4, y - 2, 6, 1);
    }
    wood(g, 205, 420, 229, -0.19, 2, t);
    wood(g, 436, 409, 201, 3.32, 3, t);
    // A branch arcs in from the side, settles among the logs and catches.
    for (let n = 0; n < Math.min(14, sticks); n++) {
      const pos = (sticks - 1 - n) % 14,
        side = pos % 2 ? 1 : -1;
      const a = n === 0 ? Math.max(0, 1 - (t - drop) / 1.08) : 0;
      g.save();
      g.translate(318 + side * (32 + pos * 5 + 196 * a), 438 - pos * 3 - 250 * a * (1.54 - a));
      g.rotate(side * (0.5 + pos * 0.23 + 4.5 * a));
      g.lineCap = "round";
      for (const [width, colour] of [
        [10, "#27152a"],
        [6, "#af542b"],
        [2, "#ffb355"],
      ] as const) {
        g.lineWidth = width;
        g.strokeStyle = colour;
        g.beginPath();
        g.moveTo(-80, 3);
        g.lineTo(-14, 0);
        g.lineTo(82, -5);
        g.moveTo(33, -3);
        g.lineTo(67, -29);
        g.stroke();
      }
      g.restore();
    }
    if (strength > 0) {
      for (let row = 0; row < h; row++) {
        const v = (h - row) / h,
          y = row + t * 93,
          drift = Math.sin(t * 2.4 - 6 * v) * 0.18 * v;
        const plume = 0.85 - 0.57 * v;
        for (let col = 0; col < w; col++) {
          const a = sample(col * 0.98 + 7 * t, y * 0.91);
          const b = sample(col * 1.8 + 12 * a + 56, row * 1.37 + t * 168);
          const c = sample(col * 3.2 + 14 * b, row * 2.3 + t * 296);
          const x = (col - w * 0.5) / (w * 0.5) + drift + (0.19 * a + 0.095 * b + 0.035 * c) * (0.35 + v);
          const u = Math.abs(x) / plume;
          const centre = 1 - u * u;
          const vortices = 0.41 * a + 0.24 * b + 0.11 * c;
          const flame = centre - v * 1.41 + vortices * (0.64 + 0.67 * v) + pulse * 0.045;
          const power = Math.max(0, Math.min(255, (flame * 294 + 22) * Math.min(1, (1 - v) * 10, v * 22)));
          const k = (power | 0) * 4,
            offset = (row * w + col) * 4;
          p[offset] = heat[k];
          p[offset + 1] = heat[k + 1];
          p[offset + 2] = heat[k + 2];
          p[offset + 3] = heat[k + 3];
        }
      }
      ink.putImageData(pixels, 0, 0);
      const height = 382 * strength;
      const width = 374 * (0.56 + 0.44 * strength);
      g.drawImage(sheet, 320 - width * 0.5, 448 - height, width, height);
      g.globalCompositeOperation = "lighter";
      bloom(g, 320, 397, 119 + pulse * 6, "#f58b1480");
      g.globalCompositeOperation = "source-over";
    }
    wood(g, 441, 461, 218, Math.PI + 0.25, 4, t);
    wood(g, 202, 464, 212, -0.24, 5, t);
    for (let i = 0; i < 103 * strength; i++) {
      const a = (t * (0.21 + (i % 9) * 0.039) + i * 0.618) % 1;
      const x = 320 + Math.sin(i * 7.21) * (82 + 98 * a) + 29 * a * Math.sin(6 * a + i + t) + 42 * a;
      const y = 432 - a * strength * (280 + 126 * Math.sin(i));
      g.globalAlpha = Math.sin(a * Math.PI) * 0.93;
      if (i % 5 === 1) bloom(g, x, y, 10 * (1 - a), "#ff7108d4");
      g.fillStyle = i % 2 ? "#fffac9" : "#ff9a36";
      g.beginPath();
      g.ellipse(x, y, (1 + (i % 3)) * (1 - a) + 0.28, 3.6 * (1 - a) + 1, Math.sin(t + i), 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    g.globalAlpha = 0.22 + 0.78 * strength;
    for (let i = 0; i < 25; i++) {
      const x = 197 + i * 10 + Math.sin(i) * 17,
        y = 453 + Math.sin(i * 7) * 18;
      const z = 1 + Math.sin(i * 2.33 + t * 3) * 0.6;
      bloom(g, x, y, 12 * z, "#ff4700c8");
      g.fillStyle = "#ffae35";
      g.fillRect(x, y, 3 * z, 1.5);
    }
    g.globalAlpha = 1;
  };
}
