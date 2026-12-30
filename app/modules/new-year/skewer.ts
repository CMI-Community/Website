import { type Batch, type Point } from "./sugar";
type Ink = CanvasRenderingContext2D;
function gleam(g: Ink, x: number, y: number, r: number, opacity: number) {
  g.save();
  g.globalAlpha = opacity;
  g.translate(x, y);
  g.scale(r, r);
  g.fillStyle = "#fffcca";
  g.strokeStyle = "#ffd575";
  g.lineWidth = 0.055;
  g.beginPath();
  g.moveTo(0, -1.45);
  g.quadraticCurveTo(0.1, -0.1, 1, 0);
  g.quadraticCurveTo(0.1, 0.1, 0, 1.45);
  g.quadraticCurveTo(-0.1, 0.1, -1, 0);
  g.quadraticCurveTo(-0.1, -0.1, 0, -1.45);
  g.fill();
  g.stroke();
  g.restore();
}
function mallow(g: Ink, c: string, i: number, s: Batch, t: number, char: number) {
  g.save();
  g.translate((i - 1) * 62, (i % 2) * 1.8);
  g.rotate((i - 1) * 0.064);
  const puff = 1 + s.gold * 0.083 + s.heat * 0.015 * Math.sin(t * 5 + i) - 0.073 * char;
  g.scale(puff, puff);
  const toasted = Math.max(0, (s.gold - 0.14) / 0.86);
  function surface() {
    g.beginPath();
    g.moveTo(-24, -25);
    g.bezierCurveTo(-18, -36, 21, -33, 26, -25);
    g.bezierCurveTo(34, -14, 31, 21, 25, 27);
    g.bezierCurveTo(18, 36, -20, 34, -26, 25);
    g.bezierCurveTo(-32, 18, -33, -18, -24, -25);
    g.closePath();
  }
  surface();
  g.fillStyle = c;
  g.shadowColor = "#42113195";
  g.shadowOffsetY = 4;
  g.shadowBlur = 9;
  g.fill();
  g.shadowColor = "transparent";
  g.clip();
  const coat = g.createLinearGradient(-8, -31, 5, 33);
  for (const [p, v] of [
    [0, "#fffcee"],
    [0.16, "#ffffff75"],
    [0.33, "#ffffffe0"],
    [0.68, "#ffe2b537"],
    [0.88, "#d4755144"],
    [1, "#ffefbc"],
  ] as const)
    coat.addColorStop(p, v);
  g.fillStyle = coat;
  g.fillRect(-36, -37, 72, 75);
  const brown = g.createLinearGradient(0, -35, 8, 35);
  brown.addColorStop(0, "#ffd88a28");
  brown.addColorStop(0.34, "#ffcc68");
  brown.addColorStop(0.75, "#db650e");
  brown.addColorStop(0.94, "#953c19");
  brown.addColorStop(1, "#ffe18a");
  g.globalAlpha = toasted;
  g.fillStyle = brown;
  g.fillRect(-36, -37, 72, 75);
  const rim = g.createRadialGradient(6, -7, 14, 4, -5, 38);
  rim.addColorStop(0, "#65303000");
  rim.addColorStop(0.85, "#6c1d2628");
  rim.addColorStop(1, "#64253899");
  g.globalAlpha = 1;
  g.fillStyle = rim;
  g.fillRect(-36, -37, 72, 75);
  g.beginPath();
  g.ellipse(-22, 0, 9, 27, -0.01, 0, 7);
  g.fillStyle = "#53183130";
  g.fill();
  g.strokeStyle = "#fff9d8ac";
  g.lineWidth = 2;
  g.stroke();
  g.globalAlpha = char;
  g.fillStyle = "#281521";
  g.fillRect(-36, -37, 72, 75);
  for (let k = 0; k < 125; k++) {
    const z = k + 16 * i,
      x = Math.sin(z * 64.14) * 28,
      y = Math.sin(z * 3.72) * 32;
    g.globalAlpha = k % 3 ? 0.06 + 0.34 * toasted : 0.48;
    g.fillStyle = char > 0.6 ? (k % 4 ? "#090d16" : "#ab6335") : k % 3 ? "#84340f" : "#fffdf0";
    g.beginPath();
    g.arc(x, y, 0.52 + (k % 5) * (0.08 + 0.21 * toasted + 0.43 * char), 0, 7);
    g.fill();
  }
  g.globalAlpha = 1 - 0.82 * char;
  g.beginPath();
  g.moveTo(-13, -20);
  g.quadraticCurveTo(-1, -25, 14, -20);
  g.strokeStyle = "#fffdf1db";
  g.lineWidth = 3;
  g.lineCap = "round";
  g.stroke();
  g.globalAlpha = 0.25 + s.heat * 0.66;
  g.strokeStyle = "#fff3ae";
  g.lineWidth = 3.6;
  surface();
  g.stroke();
  g.restore();
}
export function skewer(
  g: Ink,
  pos: Point,
  strand: string[],
  s: Batch,
  now: number,
  birth: number,
  flash: number,
  quiet: boolean,
) {
  const t = quiet ? 0 : now,
    burn = Math.max(0, (s.scorch - 0.5) * 2) ** 2;
  g.save();
  g.translate(pos.x, pos.y + (quiet ? 0 : Math.sin(2.6 * t) * 1.6));
  if (burn > 0.4)
    for (let k = 0; k < 14; k++) {
      const z = (now * 0.65 + k * 0.618) % 1;
      g.fillStyle = "rgba(43,26,40," + 0.35 * (1 - z) + ")";
      g.beginPath();
      g.arc(53 * Math.sin(k) + 24 * Math.sin(t * 2 - z * 5), -20 - 103 * z, 6 + 17 * z, 0, 7);
      g.fill();
    }
  if (flash < 0.78) {
    const r = quiet ? 53 : 126 + flash * 80;
    const light = g.createRadialGradient(0, 0, 0, 0, 0, r);
    light.addColorStop(0, "#fffdea");
    light.addColorStop(1, "#ffe88000");
    g.globalAlpha = (1 - flash / 0.78) * (quiet ? 0.28 : 1);
    g.fillStyle = light;
    g.fillRect(-r, -r, r * 2, r * 2);
    g.globalAlpha = 1;
  }
  g.rotate(0.45 + (pos.y - 260) * -0.00075 + (pos.x - 320) * 0.0006 + (quiet ? 0 : Math.cos(t * 2) * 0.014));
  g.lineCap = "round";
  for (const [offset, thick, color] of [
    [0, 14, "#481f23"],
    [-1, 10, "#ad5629"],
    [-3, 4, "#ffbc53"],
    [3, 3, "#713124"],
  ] as const) {
    g.strokeStyle = color;
    g.lineWidth = thick;
    g.beginPath();
    g.moveTo(-104, offset);
    g.lineTo(123, 1 + offset);
    g.lineTo(850, 39 + offset);
    g.stroke();
  }
  g.fillStyle = "#ffedba";
  g.beginPath();
  g.moveTo(-117, 0);
  g.lineTo(-102, -6);
  g.lineTo(-102, 5);
  g.fill();
  g.rotate(0.05);
  for (let i = 0; i < 43; i++) {
    g.fillStyle = i % 3 ? "#8c4228" : "#fdad5b";
    g.fillRect(122 + ((i * 47) % 181), -8 + (i % 10), 7 + (i % 20), 1);
  }
  for (let i = 0; i < 10; i++) {
    g.beginPath();
    g.moveTo(207 + i * 6, -16);
    g.lineTo(202 + i * 6, 7);
    g.lineWidth = 6.5;
    g.strokeStyle = i % 3 ? "#27655e" : "#ffce6c";
    g.stroke();
  }
  g.rotate(-0.05);
  for (let i = 2; i >= 0; i--) {
    const a = quiet ? 1 : Math.max(0, Math.min(1, (birth - 0.1 * i) * 3.9));
    if (!a) continue;
    g.save();
    g.translate(-170 * (1 - a), -72 * (1 - a));
    g.globalAlpha = a;
    mallow(g, strand[i], i, s, t, burn);
    g.restore();
  }
  if (flash < 1.3 && !quiet) {
    for (let k = 0; k < 14; k++) {
      const a = k * 2.4;
      gleam(
        g,
        (86 + flash * 63) * Math.sin(a),
        (44 + flash * 66) * Math.cos(a),
        7 + (k % 8),
        Math.max(0, 1 - flash / 1.3),
      );
    }
  } else if (s.lit && burn < 0.12) gleam(g, 48, -38, 12, 1);
  g.restore();
}
