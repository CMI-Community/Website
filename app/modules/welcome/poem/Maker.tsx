import { useRef, useState } from "react";
import { ArrowCounterClockwise, Eraser, UploadSimple } from "@phosphor-icons/react/ssr";
import { colors } from "./objects";
import { sections, type Entry, type Position } from "./share";
import { errorText, upload } from "./community-api";

export default function Maker({ zh, done }: { zh: boolean; done: (item: Entry) => void }) {
  const board = useRef<HTMLCanvasElement>(null);
  const last = useRef<{ x: number; y: number; id: number } | null>(null);
  const undo = useRef<ImageData[]>([]);
  const [ink, setInk] = useState<string>("#263549");
  const [slot, setSlot] = useState<Position>("object");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  function stash() {
    const ctx = board.current!.getContext("2d")!;
    undo.current.push(ctx.getImageData(0, 0, 320, 256));
    if (undo.current.length > 18) undo.current.shift();
  }
  function paint(e: React.PointerEvent<HTMLCanvasElement>) {
    if (busy || !e.isPrimary) return;
    const canvas = e.currentTarget;
    const box = canvas.getBoundingClientRect();
    const x = ((e.clientX - box.x) / box.width) * 320,
      y = ((e.clientY - box.y) / box.height) * 256;
    if (e.type === "pointerdown") {
      canvas.setPointerCapture(e.pointerId);
      stash();
      last.current = { x: x - 0.01, y, id: e.pointerId };
    }
    const from = last.current;
    if (!from || from.id !== e.pointerId) return;
    const ctx = canvas.getContext("2d")!;
    ctx.globalCompositeOperation = ink ? "source-over" : "destination-out";
    ctx.strokeStyle = ink || "#000";
    ctx.lineCap = "round";
    ctx.lineWidth = ink ? 11 : 23;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(x, y);
    ctx.stroke();
    last.current = { x, y, id: e.pointerId };
  }
  async function loadImage(file?: File) {
    if (!file) return;
    setError("");
    if (!["image/png", "image/webp", "image/jpeg"].includes(file.type) || file.size > 4 * 1024 * 1024) {
      setError(zh ? "请选 4 MB 以内的 PNG、JPG 或 WebP。" : "Choose a PNG, JPG or WebP up to 4 MB.");
      return;
    }
    const img = new Image();
    const url = URL.createObjectURL(file);
    try {
      img.src = url;
      await img.decode();
      if (img.naturalWidth * img.naturalHeight > 24000000) throw Error();
      if (!board.current) return;
      stash();
      const ctx = board.current.getContext("2d")!;
      const k = Math.min(316 / img.naturalWidth, 252 / img.naturalHeight);
      const w = img.naturalWidth * k,
        h = img.naturalHeight * k;
      ctx.clearRect(0, 0, 320, 256);
      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(img, (320 - w) / 2, (256 - h) / 2, w, h);
    } catch {
      setError(zh ? "图片过大或读取失败。" : "Image too large or unreadable.");
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  return (
    <form
      className="gc-form gc-make"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const name = String(new FormData(e.currentTarget).get("name") || "").trim();
        if (!name) return setError(zh ? "请给素材取个名字。" : "Choose a name.");
        setBusy(true);
        setError("");
        try {
          done(await upload<Entry>("props", board.current!, { name, slot }));
        } catch (err) {
          setError(errorText(err, zh));
          setBusy(false);
        }
      }}
    >
      <p>{zh ? "直接在透明画布上画，或选一张自己的图片。" : "Draw here or choose your own image."}</p>
      <canvas
        className="gc-board"
        width={320}
        height={256}
        ref={board}
        onPointerDown={paint}
        onPointerMove={paint}
        onLostPointerCapture={() => {
          last.current = null;
        }}
      />
      <div className="gc-paints">
        {colors.map(([code, cn, en]) => (
          <button
            type="button"
            key={code}
            aria-pressed={ink === code}
            aria-label={zh ? cn : en}
            style={{ backgroundColor: code }}
            onClick={() => setInk(code)}
          />
        ))}
        <button
          type="button"
          aria-label={zh ? "橡皮擦" : "Eraser"}
          aria-pressed={!ink}
          onClick={() => setInk("")}
        >
          <Eraser size={19} />
        </button>
        <button
          type="button"
          aria-label={zh ? "撤销" : "Undo"}
          onClick={() => {
            const prev = undo.current.pop();
            if (prev) board.current!.getContext("2d")!.putImageData(prev, 0, 0);
          }}
        >
          <ArrowCounterClockwise size={19} />
        </button>
      </div>
      <label className="gc-upload">
        <UploadSimple size={18} />
        {zh ? "选择图片 · 推荐透明 PNG" : "Upload · transparent PNG recommended"}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          disabled={busy}
          onChange={(e) => {
            void loadImage(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </label>
      <label>
        {zh ? "道具名" : "Name"}
        <input
          name="name"
          required
          maxLength={22}
          placeholder={zh ? "例如，蓝色小花伞" : "e.g. Blue umbrella"}
        />
      </label>
      <label>
        {zh ? "佩戴位置" : "Position"}
        <select value={slot} onChange={(e) => setSlot(e.target.value as Position)}>
          {Object.entries(sections).map(([id, v]) => (
            <option key={id} value={id}>
              {v[zh ? 0 : 1]}
            </option>
          ))}
        </select>
      </label>
      <small>
        {zh
          ? "请只分享你有权使用的图案。加入后，大家都能拿它来装扮。"
          : "Only share art you may distribute. Everyone can use shared props."}
      </small>
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="gc-button gc-solid" disabled={busy}>
        {busy ? (zh ? "保存中…" : "Saving…") : zh ? "加入共享素材库" : "Add to library"}
      </button>
    </form>
  );
}
