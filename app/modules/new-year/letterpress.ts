import type { LetterFile } from "./letters";

const face = '"Songti SC","Noto Serif CJK SC","STSong",serif';
const ink = "#153451";
const sepia = "#ab462d";
const width = 1080,
  margin = 92,
  pitch = 75;
const pageLines = 24;

export function linesOf(text: string, measure: (s: string) => number, max: number) {
  const lines: string[] = [];
  const split = Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: "grapheme" }) : null;
  for (const paragraph of text.replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n")) {
    let line = "";
    const add = (part: string) => {
      if (line && measure(line + part) > max) {
        lines.push(line);
        line = "";
      }
      line += part;
    };
    // Wrap Latin words together where possible, and keep emoji clusters intact.
    for (const part of paragraph.match(/[a-zA-Z0-9'’_-]+|[^a-zA-Z0-9'’_-]+/gu) || []) {
      if (/^[a-zA-Z0-9]/.test(part) && measure(part) <= max) add(part);
      else if (split) for (const { segment } of split.segment(part)) add(segment);
      else for (const char of part) add(char);
    }
    lines.push(line);
  }
  return lines;
}

async function asset(src: string) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

export async function composePaper(doc: LetterFile, zh: boolean) {
  const [logo, illustration] = await Promise.all([
    asset("/brand/cmi-community-logo.png").catch(() => null),
    asset("/new-year/2026/campfire-md.webp?v=2").catch(() => null),
    document.fonts.load('italic 52px "CMI Display"').catch(() => null),
  ]);
  const paper = document.createElement("canvas");
  const ctx = paper.getContext("2d");
  if (!ctx) throw Error("Canvas unavailable");
  const body = "39px " + face;
  ctx.font = body;
  const lines = linesOf(doc.text, (s) => ctx.measureText(s).width, width - margin * 2);
  const count = Math.max(1, Math.ceil(lines.length / pageLines));
  const year = doc.year === "past" ? 2026 : 2027;
  const title = zh ? "写给 " + year + " 年的我" : "Dear " + year + " me";
  return {
    count,
    render: async (index: number) => {
      const page = lines.slice(index * pageLines, (index + 1) * pageLines);
      const rows = Math.max(9, page.length);
      const bottom = 345 + rows * pitch;
      paper.width = width;
      paper.height = bottom + 405;
      const h = paper.height;
      ctx.fillStyle = "#fff7e1";
      ctx.fillRect(0, 0, width, h);
      const wash = ctx.createRadialGradient(480, h / 2, 40, 480, h / 2, h * 0.6);
      wash.addColorStop(0, "#fffdf6");
      wash.addColorStop(1, "#fff2d6");
      ctx.fillStyle = wash;
      ctx.fillRect(0, 0, width, h);
      const line = (x: number, y: number, x2: number, y2: number, color: string, weight = 1) => {
        ctx.strokeStyle = color;
        ctx.lineWidth = weight;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      };
      for (let i = -1; i < 24; i++) line(i * 56, 20, i * 56 + 28, -12, i % 2 ? sepia : ink, 18);
      if (logo) {
        const w = 89,
          h = (w * logo.height) / logo.width;
        ctx.drawImage(logo, margin - 5, 108 - h / 2, w, h);
      }
      ctx.fillStyle = ink;
      ctx.font = 'italic 52px "CMI Display",Georgia,serif';
      ctx.fillText("CMI Community", logo ? 195 : margin, 125);
      ctx.fillStyle = sepia;
      ctx.font = "bold 23px sans-serif";
      ctx.fillText(
        zh
          ? "清迈   ·   跨年邮局     /     2026 — 2027"
          : "CHIANG MAI    /    NEW YEAR POST    •    2026 — 2027",
        margin,
        181,
        545,
      );
      // Perforated commemorative stamp and a cancellation mark.
      ctx.save();
      ctx.translate(918, 141);
      ctx.rotate(0.087);
      ctx.fillStyle = "#96391e";
      ctx.fillRect(-82, -98, 164, 196);
      ctx.fillStyle = "#fff7e1";
      for (let i = -80; i <= 80; i += 16)
        for (const j of [-1, 1]) {
          ctx.beginPath();
          ctx.arc(i, j * 98, 5, 0, Math.PI * 2);
          ctx.fill();
          ctx.beginPath();
          ctx.arc(j * 82, i, 5, 0, Math.PI * 2);
          ctx.fill();
        }
      if (illustration)
        ctx.drawImage(
          illustration,
          illustration.width * 0.59,
          0,
          illustration.height,
          illustration.height,
          -69,
          -85,
          138,
          138,
        );
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff6db";
      ctx.font = "bold 22px Georgia";
      ctx.fillText("CMI   ✦   27", 0, 79);
      ctx.restore();
      ctx.save();
      ctx.translate(764, 165);
      ctx.rotate(-0.19);
      ctx.strokeStyle = "#995833ba";
      ctx.fillStyle = ctx.strokeStyle;
      ctx.lineWidth = 3;
      for (const radius of [87, 79]) {
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.textAlign = "center";
      ctx.font = "bold 18px Georgia";
      ctx.fillText("CHIANG MAI", 0, -33);
      ctx.fillText("✦   CMI   ✦", 0, 48);
      ctx.font = "bold 24px Georgia";
      ctx.fillText("31.12.2026", 0, 8);
      for (const y of [-19, 21]) line(-80, y, 80, y, "#995833ba", 2);
      ctx.restore();
      ctx.fillStyle = ink;
      ctx.font = "bold 54px " + face;
      ctx.fillText(title, margin, 294);
      for (let i = 0; i < rows; i++) {
        const y = 345 + i * pitch;
        line(margin, y + pitch - 5, width - margin, y + pitch - 5, "#beb7a7", 1.6);
        ctx.font = body;
        ctx.fillStyle = ink;
        ctx.fillText(page[i] || "", margin, y + pitch - 22, width - margin * 2);
      }
      ctx.fillStyle = sepia;
      ctx.font = "italic 27px Georgia";
      ctx.fillText(
        count > 1 ? String(index + 1) + "   /   " + count : "31 December 2026",
        margin,
        bottom + 83,
      );
      ctx.textAlign = "right";
      ctx.fillStyle = ink;
      ctx.font = "41px " + face;
      if (index === count - 1) ctx.fillText(doc.author, width - margin, bottom + 86, 598);
      const foot = h - 264;
      ctx.fillStyle = ink;
      ctx.fillRect(0, foot, width, 264);
      if (illustration) {
        const crop = (illustration.width * 264) / width;
        ctx.drawImage(
          illustration,
          0,
          (illustration.height - crop) * 0.52,
          illustration.width,
          crop,
          0,
          foot,
          width,
          264,
        );
      }
      const fade = ctx.createLinearGradient(0, 0, width * 0.65, 0);
      fade.addColorStop(0, "#071433ef");
      fade.addColorStop(1, "#07143300");
      ctx.fillStyle = fade;
      ctx.fillRect(0, foot, width, 264);
      ctx.textAlign = "left";
      ctx.fillStyle = "#ffda81";
      ctx.font = 'italic 59px "CMI Display",Georgia,serif';
      ctx.fillText("Happy New Year", margin, foot + 125);
      ctx.font = "bold 24px " + face;
      ctx.fillStyle = "#fff5d9";
      ctx.fillText(zh ? "清迈  ·  感谢你与我们一起跨年" : "Thank you for being here.", margin, foot + 181);
      return new Promise<Blob>((resolve, reject) =>
        paper.toBlob((b) => (b ? resolve(b) : reject(Error())), "image/png"),
      );
    },
  };
}
