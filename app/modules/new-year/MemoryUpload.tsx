import { useState, useEffect, useRef } from "react";
import { Camera, Plus } from "@phosphor-icons/react/ssr";
import { getName } from "./participation-log";
import { Modal } from "./Participation";
import { resizePhoto } from "./board";
import { PhotoDate } from "./PhotoDate";
import { contribute } from "./collections";

type Slot = {
  file: File;
  taken?: string;
  id: string;
  body: string;
  status?: "sent" | "pending";
  error?: string;
};
function Preview({ file }: { file: File }) {
  const [url, show] = useState("");
  useEffect(() => {
    const link = URL.createObjectURL(file);
    const id = window.setTimeout(() => show(link), 0);
    return () => {
      clearTimeout(id);
      URL.revokeObjectURL(link);
    };
  }, [file]);
  return url ? <img src={url} alt={file.name} /> : null;
}

export function MemoryUpload({
  zh,
  close,
  refresh,
}: {
  zh: boolean;
  close: () => void;
  refresh: () => void;
}) {
  const [slots, set] = useState<Slot[]>([]);
  const [cursor, select] = useState(0);
  const [busy, working] = useState(false);
  const [notice, say] = useState("");
  const [author, sign] = useState(getName);
  const [checked, consent] = useState(false);
  const [confirm, ask] = useState(false);
  const stop = useRef(false);
  const item = slots[cursor],
    left = slots.filter((s) => !s.status),
    done = slots.length - left.length;
  function change(id: string, patch: Partial<Slot>) {
    set((old) => old.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  }
  function leave() {
    if (busy) return;
    if (left.length && !confirm) {
      ask(true);
      return;
    }
    close();
  }
  async function send() {
    if (busy || !left.length || !checked) return;
    working(true);
    ask(false);
    stop.current = false;
    let firstError = -1;
    let complete = done;
    for (const s of left) {
      if (stop.current) break;
      const index = slots.indexOf(s);
      select(index);
      change(s.id, { error: "" });
      say((zh ? "正在保存 " : "Saving ") + (index + 1) + " / " + slots.length);
      try {
        const blob = await resizePhoto(s.file, true);
        for (;;) {
          if (stop.current) break;
          try {
            const result = await contribute("memory", s.id, blob, author, s.body, s.taken);
            change(s.id, { status: result.state === "public" ? "sent" : "pending" });
            complete++;
            break;
          } catch (e) {
            if ((e as { status?: number }).status !== 429) throw e;
            say(zh ? "稍等，正在排队，10 秒后自动继续。" : "Queued. Continuing in 10 seconds.");
            await new Promise((resolve) => window.setTimeout(resolve, 10000));
          }
        }
      } catch (error) {
        if (firstError < 0) firstError = index;
        change(s.id, { error: error instanceof Error ? error.message : "请重试" });
        if (!navigator.onLine || (error as { status?: number }).status === 409) break;
      }
    }
    if (firstError >= 0) select(firstError);
    say(
      complete === slots.length
        ? zh
          ? "这一组已保存。电脑打开「跨年照片墙」就能看到已公开的照片。"
          : "Saved. Public photos appear automatically on the big screen."
        : zh
          ? "未完成的可以继续上传，已保存的不会重复提交。"
          : "Resume to send only unfinished pictures.",
    );
    working(false);
    refresh();
  }
  return (
    <Modal style="ny-memory-form" title={zh ? "上传到跨年照片墙" : "Post to the photo wall"} close={leave}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <p>
          {zh
            ? "今晚的合照、这一年的回忆，都可以贴在一起。可多选，每张都能写几句。"
            : "Share one or more photos from tonight or the year. Give each one a caption if you like."}
        </p>
        {!busy && (
          <label className={item ? "ny-more-files" : "ny-drop"}>
            {item ? <Plus /> : <Camera size={32} />}{" "}
            {item ? (zh ? "再加照片" : "Add photos") : zh ? "拍照或从相册选 · 可多选" : "Choose photos"}
            <input
              type="file"
              accept="image/jpeg,image/webp,image/png,image/heic,image/heif,image/avif"
              multiple
              onChange={(e) => {
                const batch = Array.from(e.target.files || [], (file) => ({
                  file,
                  id: crypto.randomUUID(),
                  body: "",
                }));
                if (batch.length) {
                  set((old) => [...old, ...batch]);
                  select(slots.length);
                  say("");
                  ask(false);
                  consent(false);
                }
                e.target.value = "";
              }}
            />
          </label>
        )}
        {item && (
          <>
            <div className="ny-preview">
              <Preview key={item.id} file={item.file} />
            </div>
            <div className="ny-tools ny-bar">
              <button
                type="button"
                className="ny-link"
                disabled={busy || !cursor}
                onClick={() => select(cursor - 1)}
              >
                ← {zh ? "上一张" : "Previous"}
              </button>
              <b>
                {cursor + 1} / {slots.length}
              </b>
              <button
                type="button"
                className="ny-link"
                disabled={busy || cursor === slots.length - 1}
                onClick={() => select(cursor + 1)}
              >
                {zh ? "下一张" : "Next"} →
              </button>
            </div>
            <label>
              {zh ? "给这张照片写几句 · 选填" : "Caption · optional"}
              <textarea
                maxLength={180}
                rows={2}
                disabled={busy || !!item.status}
                placeholder={
                  zh ? "直到现在，看到这张照片我还会笑，因为……" : "This photo still makes me smile because…"
                }
                value={item.body}
                onChange={(e) => change(item.id, { body: e.target.value })}
              />
            </label>
            <PhotoDate
              zh={zh}
              disabled={busy || !!item.status}
              value={item.taken}
              onChange={(taken) => change(item.id, { taken })}
            />
            {item.error && (
              <p className="ny-warning" role="alert">
                {item.error}
              </p>
            )}
            {item.status ? (
              <b>
                {item.status === "sent"
                  ? zh
                    ? "已上墙 · 大屏会自动更新"
                    : "On the wall"
                  : zh
                    ? "已保存 · 未公开"
                    : "Saved · Private"}
              </b>
            ) : (
              !busy && (
                <button
                  type="button"
                  className="ny-link"
                  onClick={() => {
                    set(slots.filter((x) => x !== item));
                    select(Math.max(0, cursor - 1));
                    say("");
                    ask(false);
                  }}
                >
                  {zh ? "移出这一张" : "Remove this selection"}
                </button>
              )
            )}
          </>
        )}
        {!!left.length && (
          <>
            <label>
              {zh ? "这组照片的署名 · 选填" : "Signature · optional"}
              <input value={author} maxLength={24} disabled={busy} onChange={(e) => sign(e.target.value)} />
            </label>
            <label className="ny-consent">
              <input
                type="checkbox"
                required
                checked={checked}
                disabled={busy}
                onChange={(e) => consent(e.target.checked)}
              />
              <span>
                {zh
                  ? "我已征得出镜者同意，允许 CMI 保存去除定位信息的照片副本及文字，并在官网和大屏公开。署名会列入共同参与名单。可在上传时的浏览器里从「本机投稿」撤回。"
                  : "I have permission for CMI to store and display these photos and text on the website and screen. My name will be credited. I can withdraw them under On this device in this browser."}
              </span>
            </label>
          </>
        )}
        {slots.length > 0 && (
          <p role="status">
            {notice} {zh ? "已保存 " : "Saved "}
            {done} / {slots.length}
          </p>
        )}
        {busy ? (
          <button
            type="button"
            className="ny-link"
            onClick={() => {
              stop.current = true;
              say(zh ? "完成当前请求后暂停" : "Pausing…");
            }}
          >
            {zh ? "暂停上传" : "Pause"}
          </button>
        ) : left.length ? (
          <button type="submit" className="ny-action">
            {zh ? "上传到照片墙" : "Save & share"} · {left.length}
          </button>
        ) : (
          !!done && (
            <button className="ny-action" type="button" onClick={close}>
              {zh ? "回到照片墙" : "Back to the wall"}
            </button>
          )
        )}
        {confirm && (
          <div className="ny-tools">
            <strong>{zh ? "尚有未上传的照片。" : "Some photos are unsent."}</strong>
            <button type="button" onClick={leave}>
              {zh ? "放弃未上传的" : "Discard unsent"}
            </button>
            <button type="button" onClick={() => ask(false)}>
              {zh ? "继续" : "Continue"}
            </button>
          </div>
        )}
      </form>
    </Modal>
  );
}
