import { z } from "zod";

// The model tailors a cap to the lens. Keep its lower band on the forehead
// even when the chosen crown or ears have a different height.
export const knitting = z.object({
  wool: z.string(),
  trim: z.string(),
  lining: z.string(),
  ears: z.enum(["none", "pointed", "round", "long"]),
  detail: z.enum(["plain", "star", "heart", "flower", "pom"]),
  angle: z.number(),
  earHeight: z.number(),
  earSpread: z.number(),
});
export function knitCap(data: z.infer<typeof knitting>) {
  const color = (value: string, fallback: string) => (/^#[A-Fa-f0-9]{6}$/.test(value) ? value : fallback);
  const wool = color(data.wool, "#60bea6"),
    trim = color(data.trim, "#378d80"),
    lining = color(data.lining, "#ffc9a8");
  const max = (value: number, min: number, limit: number) =>
    Math.max(min, Math.min(limit, Math.round(value)));
  const angle = max(data.angle, -9, 9);
  const h = max(data.earHeight, 62, 135) / 100;
  const spread = max(data.earSpread, 74, 115);
  const ear =
    data.ears === "pointed"
      ? '<path d="M-47 24 Q-60 -22 -40 -95 Q-30 -116 47 -33 L48 26Z" fill="url(#c)"/><path d="M-24 1 Q-32 -36 -26 -69 Q-21 -76 20 -22Z" fill="' +
        lining +
        '"/>'
      : data.ears === "round"
        ? '<circle cy="-30" r="53" fill="url(#c)"/><circle cy="-30" r="30" fill="' + lining + '"/>'
        : data.ears === "long"
          ? '<ellipse rx="36" ry="88" cy="-49" fill="url(#c)"/><ellipse rx="16" ry="64" cy="-45" fill="' +
            lining +
            '"/>'
          : "";
  const ornament = {
    plain: "",
    flower:
      '<g transform="translate(275 203)">' +
      [0, 72, 144, 216, 288]
        .map((a) => '<ellipse cy="-17" rx="10" ry="16" fill="' + lining + '" transform="rotate(' + a + ')"/>')
        .join("") +
      '<circle r="11" fill="#eeb34e"/></g>',
    star: '<path d="m111 173 9 19 22 3-16 16 4 22-19-11-19 11 4-22-16-16 22-3Z" fill="' + lining + '"/>',
    heart:
      '<path d="M275 227 Q228 196 251 181 Q266 170 275 188 Q284 170 299 181 Q322 196 275 227" fill="' +
      lining +
      '"/>',
    pom:
      '<circle cx="200" cy="50" r="38" fill="' +
      lining +
      '"/><circle cx="191" cy="37" r="13" fill="#fff" opacity=".35"/>',
  }[data.detail];
  const ears = [-1, 1]
    .map(
      (sign) =>
        '<g transform="translate(' +
        (200 + sign * spread) +
        " 134) scale(" +
        -sign +
        " " +
        h +
        ') rotate(-9)">' +
        ear +
        "</g>",
    )
    .join("");
  const ribs = Array.from(
    { length: 21 },
    (_, k) =>
      '<path d="M' +
      (65 + k * 13.5) +
      ' 0 l-4 42" transform="translate(0 ' +
      (191 + 0.16 * (k - 10) ** 2) +
      ')"/>',
  ).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="320">
  <defs>
    <radialGradient id="c" cx=".33" cy=".24" r=".84"><stop stop-color="${wool}"/><stop offset=".58" stop-color="${wool}"/><stop offset="1" stop-color="${trim}"/></radialGradient>
    <linearGradient id="b" x2=".1" y2="1"><stop stop-color="#fff" stop-opacity=".38"/><stop offset=".38" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#1f1726" stop-opacity=".28"/></linearGradient>
  </defs>
  <g transform="rotate(${angle} 200 184)" stroke="#282237" stroke-opacity=".14" stroke-width="3">
    ${ears}
    <path d="M45 226 C42 7 358 7 355 226Z" fill="url(#c)"/>
    <path d="M45 226 C42 7 358 7 355 226Z" fill="url(#b)"/>
    <path d="M87 153 Q105 108 160 93" stroke-linecap="round" fill="none" stroke="#fff" stroke-width="17" stroke-opacity=".24"/>
    <path d="M39 210 Q40 196 57 192 Q200 158 343 192 Q361 196 361 210 L357 248 Q355 263 334 259 Q200 238 66 259 Q41 264 40 239Z" fill="${trim}"/>
    <path d="M39 210 Q40 196 57 192 Q200 158 343 192 Q361 196 361 210 L357 248 Q355 263 334 259 Q200 238 66 259 Q41 264 40 239Z" fill="url(#b)"/>
    <g stroke="#fff" stroke-width="5" stroke-opacity=".17" stroke-linecap="round">${ribs}</g>${ornament}
  </g></svg>`;
}
