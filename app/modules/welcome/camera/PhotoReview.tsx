import { useLayoutEffect, useRef, useState } from "react";
import {
  ArrowCounterClockwise,
  Checkerboard,
  DownloadSimple,
  ImageSquare,
  Share,
  X,
} from "@phosphor-icons/react/ssr";
import type { Photos } from "./photo";

type Props = {
  zh: boolean;
  exposure: Promise<Photos>;
  retake: () => void;
  done: () => void;
};

export function PhotoReview({ zh, exposure, retake, done }: Props) {
  const modal = useRef<HTMLDialogElement>(null);
  const [images, setImages] = useState<Record<keyof Photos, { url: string; file: File }>>();
  const [format, setFormat] = useState<keyof Photos>("page");
  const [error, setError] = useState("");
  const file = images?.[format].file;
  const url = images?.[format].url;
  const page = zh ? "完整画面" : "Full scene";
  const logo = zh ? "透明 LOGO" : "Logo only";
  const close = zh ? "完成" : "Done";
  useLayoutEffect(() => {
    const dialog = modal.current!;
    let live = true;
    const previews: string[] = [];
    function preview(file: File) {
      const url = URL.createObjectURL(file);
      previews.push(url);
      return { file, url };
    }
    dialog.showModal();
    void exposure.then(
      (photos) => {
        if (live) setImages({ page: preview(photos.page), logo: preview(photos.logo) });
      },
      () => {
        if (live)
          setError(
            zh ? "没能保存这一帧，请等待画面加载后重拍。" : "Wait for the scene to load, then retake.",
          );
      },
    );
    return () => {
      live = false;
      dialog.close();
      for (const src of previews) URL.revokeObjectURL(src);
    };
  }, [exposure, zh]);

  const canShare = file && typeof navigator.share === "function" && navigator.canShare?.({ files: [file] });
  async function share() {
    if (!file) return;
    setError("");
    try {
      await navigator.share({ files: [file] });
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      setError(
        zh ? "系统分享不可用，可以下载或长按图片保存。" : "Download or press and hold the image to save it.",
      );
    }
  }

  return (
    <dialog
      className="gp-review"
      data-cm-explicit-close=""
      ref={modal}
      aria-label={zh ? "照片预览" : "Photo preview"}
      onCancel={(e) => e.preventDefault()}
      onWheel={(e) => e.stopPropagation()}
    >
      <div className="gp-review-top">
        <div className="gp-formats" role="group" aria-label={zh ? "照片范围" : "Framing"}>
          <button type="button" aria-pressed={format === "page"} onClick={() => setFormat("page")}>
            <ImageSquare size={19} />
            {page}
          </button>
          <button type="button" aria-pressed={format === "logo"} onClick={() => setFormat("logo")}>
            <Checkerboard size={19} />
            {logo}
          </button>
        </div>
        <button className="gp-review-done" type="button" onClick={done} title={close} aria-label={close}>
          <X size={21} />
        </button>
      </div>
      <div className="gp-print" data-format={format} aria-busy={!file && !error}>
        {file && url ? (
          <img src={url} alt={format === "page" ? page : logo} />
        ) : (
          !error && <span role="status">{zh ? "正在冲印…" : "Developing…"}</span>
        )}
      </div>
      <div className="gp-review-bottom">
        {error && <p role="alert">{error}</p>}
        <div className="gp-photo-actions">
          <button type="button" className="gp-retake" onClick={retake}>
            <ArrowCounterClockwise size={19} />
            {zh ? "重拍" : "Retake"}
          </button>
          {file && url && (
            <a href={url} download={file.name} className="gp-photo-download">
              <DownloadSimple size={19} weight="bold" />
              {zh ? "下载" : "Download"} PNG
            </a>
          )}
          {canShare && (
            <button type="button" className="gp-photo-share" onClick={() => void share()}>
              <Share size={19} />
              {zh ? "分享" : "Share"}
            </button>
          )}
        </div>
      </div>
    </dialog>
  );
}
