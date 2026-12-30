import { useEffect, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { DownloadSimple } from "@phosphor-icons/react/ssr";
import { stats, type LogItem } from "./participation-log";

export function tally(log: LogItem[], zh: boolean) {
  const s = stats(log);
  return [
    [s.events, zh ? "往期活动" : "Past events"],
    [s.photos, zh ? "共传照片" : "All photos"],
    [s.memories, zh ? "其中幸福瞬间" : "Memories"],
    [s.voices, zh ? "语音片段" : "Voice notes"],
    [s.comments, zh ? "文字弹幕" : "Messages"],
    [s.keywords, zh ? "年度关键词" : "Keywords"],
    [s.past, zh ? "给过去的信" : "To 2026"],
    [s.future, zh ? "给未来的信" : "To 2027"],
    [s.wishes, zh ? "新年祝福" : "Wishes"],
    [s.logos, zh ? "Logo 创作" : "Logo art"],
    [s.groceries, zh ? "登记食材" : "Ingredients"],
    s.roasts
      ? ([s.roasts, zh ? "棉花糖串" : "Skewers"] as const)
      : ([s.total, zh ? "投稿与信件" : "Posts & letters"] as const),
  ] as const;
}
function draw(
  canvas: HTMLCanvasElement,
  qr: HTMLCanvasElement,
  name: string,
  log: LogItem[],
  quote: string,
  showEvents: boolean,
  zh: boolean,
  images: HTMLImageElement[],
) {
  const g = canvas.getContext("2d")!,
    navy = "#102043",
    cream = "#fff8e9",
    gold = "#ffd375";
  g.fillStyle = navy;
  g.fillRect(0, 0, 1080, 1600);
  if (images[0].naturalWidth) g.drawImage(images[0], 0, 1120, 1080, 480);
  for (let i = 0; i < 64; i++) {
    g.fillStyle = i % 3 ? "#f8c979" : "#fff2cb";
    g.beginPath();
    g.arc((i * 209) % 1080, (i * 167) % 400, (i % 3) + 1, 0, 7);
    g.fill();
  }
  function type(s: string, x: number, y: number, size: number, color: string, limit = 940, style = "700") {
    g.font = style + " " + size + "px Manrope, 'PingFang SC', sans-serif";
    g.fillStyle = color;
    const chars = Array.from(s);
    while (chars.length > 0 && g.measureText(chars.join("")).width > limit - 25) chars.pop();
    g.fillText(chars.join("") + (chars.length < Array.from(s).length ? "…" : ""), x, y, limit);
  }
  if (images[1].naturalWidth) g.drawImage(images[1], 60, 38, 92, 92);
  g.fillStyle = cream;
  g.font = 'italic 52px "CMI Display", Georgia, serif';
  g.fillText("CMI Community", 164, 106);
  type("CHIANG MAI   /   31 DEC 2026", 638, 98, 25, gold, 411);
  type(name || (zh ? "一位跨年的朋友" : "A friend"), 70, 224, 66, gold);
  type(zh ? "我在 CMI 的 2026" : "My 2026 at CMI", 66, 342, 94, cream);
  g.fillStyle = cream;
  g.beginPath();
  g.roundRect(46, 396, 988, 825, 34);
  g.fill();
  tally(log, zh).forEach(([n, title], i) => {
    const x = 94 + (i % 3) * 311,
      y = 491 + Math.floor(i / 3) * 141;
    type(String(n), x, y, 68, i % 3 === 0 ? "#a93c27" : navy, 253);
    type(title, x, y + 48, 30, "#4e514e", 279);
  });
  g.strokeStyle = "#c9ac77";
  g.setLineDash([9, 10]);
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(96, 976);
  g.lineTo(975, 976);
  g.stroke();
  const events = log.flatMap((r) => (r.event ? [r.event.title] : []));
  if (showEvents && events.length) type(events.join("　·　"), 90, 1049, 32, "#843624", 900);
  else
    type(
      zh ? "清迈有一堆火，我们在不同的地方围坐。" : "One fire in Chiang Mai, many places around it.",
      90,
      1049,
      32,
      "#843624",
      900,
    );
  const q = quote || (zh ? "2026，感谢有你。" : "Thank you for sharing 2026 with us.");
  type("“" + q + "”", 90, 1143, 42, navy, 904);
  g.fillStyle = cream;
  g.fillRect(66, 1277, 210, 210);
  g.drawImage(qr, 71, 1282, 200, 200);
  type("cmi.community", 66, 1535, 26, cream, 247);
}
export function Card({ zh, log, initial }: { zh: boolean; log: LogItem[]; initial: string }) {
  const [name, rename] = useState(initial),
    [quote, choose] = useState(""),
    [include, toggle] = useState(false);
  const [url, show] = useState(""),
    [error, warn] = useState(false);
  const code = useRef<HTMLCanvasElement>(null);
  const lines = log.flatMap((x) => (x.body ? [x.body] : []));
  useEffect(() => {
    let cancelled = false;
    async function render() {
      const images = ["/new-year/2026/campfire-md.webp?v=2", "/brand/cmi-community-logo.png"].map((src) => {
        const image = new Image();
        image.src = src;
        return image;
      });
      await Promise.allSettled([...images.map((i) => i.decode()), document.fonts.ready]);
      if (cancelled || !code.current) return;
      const canvas = document.createElement("canvas");
      canvas.width = 1080;
      canvas.height = 1600;
      draw(canvas, code.current, name.trim(), log, quote, include, zh, images);
      show(canvas.toDataURL("image/png"));
      warn(false);
    }
    const timer = window.setTimeout(() => {
      void render().catch(() => {
        if (!cancelled) warn(true);
      });
    }, 160);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [name, quote, log, include, zh]);
  return (
    <div className="ny-card">
      <input
        value={name}
        maxLength={24}
        onChange={(e) => {
          show("");
          rename(e.target.value);
        }}
        aria-label={zh ? "图片署名" : "Name on card"}
        placeholder={zh ? "分享图署名 · 留空匿名" : "Optional name"}
      />
      {lines.length > 0 && (
        <select
          value={quote}
          onChange={(e) => {
            show("");
            choose(e.target.value);
          }}
          aria-label={zh ? "选一句自己的话" : "Choose your line"}
        >
          <option value="">{zh ? "不放聊天内容" : "Leave out my messages"}</option>
          {lines.map((x, i) => (
            <option key={i} value={x}>
              {x}
            </option>
          ))}
        </select>
      )}
      <label className="ny-consent">
        <input
          type="checkbox"
          checked={include}
          onChange={(e) => {
            show("");
            toggle(e.target.checked);
          }}
        />
        {zh ? "显示勾选过的活动标题" : "Include past event titles"}
      </label>
      <QRCodeCanvas ref={code} value="https://cmi.community/new-year/2026" size={200} marginSize={4} hidden />
      {url ? (
        <>
          <img width={1080} height={1600} src={url} alt={zh ? "贡献图预览" : "Preview"} />
          <a className="ny-action" href={url} download="CMI-2026.png">
            <DownloadSimple />
            {zh ? "保存分享图" : "Save PNG"}
          </a>
        </>
      ) : (
        <p>{error ? (zh ? "无法画出图片，请换个浏览器。" : "Try another browser.") : "…"}</p>
      )}
      <p>
        {zh
          ? "可长按图片保存。只在本机生成，预览后自行分享。"
          : "Long press to save. Generated locally for you to share."}
      </p>
    </div>
  );
}
