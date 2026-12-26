import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useLayoutEffect,
  type TouchEvent,
} from "react";
import { createPortal } from "react-dom";
import type { PhotoRecord } from "../photo-catalog";
import "./photo-museum.css";
import { ViewportImage } from "../../media/ViewportMedia";
import { RollingTrack } from "../../media/RollingTrack";

interface PhotoMuseumProps {
  zh?: boolean;
  photos: PhotoRecord[];
  visible?: boolean;
  near?: boolean;
  assetBase: string;
}

const LANE_COUNT = 7;

function assetUrl(assetBase: string, path: string): string {
  if (path.startsWith("/")) return path;
  return `${assetBase.replace(/\/$/, "")}/${path}`;
}

function PhotoCard({
  photo,
  assetBase,
  zh,
  onOpen,
  duplicate = false,
}: {
  photo: PhotoRecord;
  assetBase: string;
  zh: boolean;
  onOpen: (photo: PhotoRecord, trigger: HTMLButtonElement) => void;
  duplicate?: boolean;
}) {
  const [failed, setFailed] = useState(false);

  return (
    <button
      className="photo-museum__card"
      type="button"
      style={{ aspectRatio: `${photo.width} / ${photo.height}` }}
      onClick={(event) => onOpen(photo, event.currentTarget)}
      tabIndex={duplicate ? -1 : 0}
      data-photo-id={photo.id}
      aria-label={`${zh ? "放大查看：" : "View photo: "}${photo.alt}`}
    >
      {failed ? (
        <span className="photo-museum__image-error" role="img" aria-label={photo.alt}>
          <b>{zh ? "影像暂时无法显示" : "Image unavailable"}</b>
          <small>{photo.id}</small>
        </span>
      ) : (
        <ViewportImage
          src={assetUrl(assetBase, photo.thumbnailPath)}
          alt={photo.alt}
          draggable="false"
          onError={() => setFailed(true)}
        />
      )}
      <span className="photo-museum__card-index" aria-hidden="true">
        {String(photo.displayOrder).padStart(2, "0")}
      </span>
    </button>
  );
}

function PhotoLane({
  photos,
  assetBase,
  zh,
  direction,
  laneIndex,
  onOpen,
}: {
  photos: PhotoRecord[];
  assetBase: string;
  direction: "left" | "right";
  laneIndex: number;
  zh: boolean;
  onOpen: (photo: PhotoRecord, trigger: HTMLButtonElement) => void;
}) {
  const lane = useRef<HTMLDivElement>(null);
  const [bounds, setBounds] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const element = lane.current!;
    const resize = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setBounds({ width, height });
    });
    resize.observe(element);
    return () => resize.disconnect();
  }, []);
  return (
    <div
      className={`photo-museum__lane photo-museum__lane--${direction}`}
      data-lane={laneIndex + 1}
      ref={lane}
    >
      {bounds.width > 0 && <RollingTrack
        className="photo-museum__track"
        setClass="photo-museum__set"
        count={photos.length}
        extent={bounds.width + 42}
        reverse={direction === "right"}
        seconds={3.2}
        distance={i => Math.max(46, bounds.height * photos[i].width / photos[i].height) + (bounds.width <= 720 ? 2 : 3)}
        renderItem={(index, duplicate) => <PhotoCard
          key={photos[index].id}
          zh={zh}
          photo={photos[index]}
          assetBase={assetBase}
          onOpen={onOpen}
          duplicate={duplicate}
        />}
      />}
    </div>
  );
}

export function PhotoMuseum({ photos, assetBase, zh = true, visible = true, near = true }: PhotoMuseumProps) {
  const orderedPhotos = useMemo(
    () => [...photos].sort((a, b) => a.displayOrder - b.displayOrder),
    [photos],
  );
  const lanes = useMemo(
    () => Array.from({ length: LANE_COUNT }, (_, laneIndex) =>
      orderedPhotos.filter((_, photoIndex) => photoIndex % LANE_COUNT === laneIndex),
    ),
    [orderedPhotos],
  );
  const [paused, setPaused] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const previousScrollRef = useRef<ScrollToOptions | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const [failedPhotoId, setFailedPhotoId] = useState<string | null>(null);
  const isOpen = selectedIndex !== null;

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const frame = window.requestAnimationFrame(() => {
      if (reducedMotion.matches) setPaused(true);
    });
    const onChange = (event: MediaQueryListEvent) => {
      if (event.matches) setPaused(true);
    };
    reducedMotion.addEventListener("change", onChange);
    return () => {
      window.cancelAnimationFrame(frame);
      reducedMotion.removeEventListener("change", onChange);
    };
  }, []);

  const openPhoto = useCallback(
    (photo: PhotoRecord, trigger: HTMLButtonElement) => {
      const index = orderedPhotos.findIndex((item) => item.id === photo.id);
      if (index < 0) return;
      previousFocusRef.current = trigger;
      previousScrollRef.current = { left: window.scrollX, top: window.scrollY, behavior: "instant" };
      setSelectedIndex(index);
    },
    [orderedPhotos],
  );

  const closePhoto = useCallback(() => {
    setSelectedIndex(null);
    window.requestAnimationFrame(() => {
      previousFocusRef.current?.focus({ preventScroll: true });
      if (previousScrollRef.current) window.scrollTo(previousScrollRef.current);
    });
  }, []);

  const movePhoto = useCallback(
    (step: number) => {
      setSelectedIndex((current) => {
        if (current === null) return null;
        return (current + step + orderedPhotos.length) % orderedPhotos.length;
      });
    },
    [orderedPhotos.length],
  );

  useEffect(() => {
    if (!isOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus({ preventScroll: true });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); closePhoto(); }
      if (event.key === "ArrowLeft") { event.preventDefault(); movePhoto(-1); }
      if (event.key === "ArrowRight") { event.preventDefault(); movePhoto(1); }
      if (event.key !== "Tab" || !dialogRef.current) return;

      const focusable = Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>("button:not([disabled]):not([tabindex='-1']), a[href]"),
      );
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [closePhoto, movePhoto, isOpen]);

  const handleTouchStart = (event: TouchEvent) => {
    const touch = event.touches[0];
    touchStartRef.current = touch ? { x: touch.clientX, y: touch.clientY } : null;
  };

  const handleTouchEnd = (event: TouchEvent) => {
    const start = touchStartRef.current;
    const end = event.changedTouches[0];
    touchStartRef.current = null;
    if (!start || !end) return;
    const dx = end.clientX - start.x;
    if (Math.abs(dx) < 48 || Math.abs(dx) <= Math.abs(end.clientY - start.y)) return;
    movePhoto(dx < 0 ? 1 : -1);
  };

  const selectedPhoto = selectedIndex === null ? null : orderedPhotos[selectedIndex];
  return (
    <div className="photo-museum" data-paused={paused || isOpen || !visible ? "true" : "false"}>
      <header className="photo-museum__header">
        <div>
          <p>PHOTO MUSEUM · COMMUNITY MEMORY</p>
          <h2>{zh ? "我们一起留下的现场" : "Moments together"}</h2>
        </div>
        <div className="photo-museum__header-meta">
          <span>{String(orderedPhotos.length).padStart(2, "0")} FRAGMENTS</span>
          <span>CHIANG MAI</span>
          <button type="button" onClick={() => setPaused((value) => !value)} aria-pressed={paused}>
            <b aria-hidden="true">{paused ? "▶" : "Ⅱ"}</b>
            {paused ? (zh ? "继续流动" : "Resume") : (zh ? "暂停流动" : "Pause")}
          </button>
        </div>
      </header>

      <div className="photo-museum__viewport" aria-label={zh ? "CMI Community 动态照片墙" : "CMI Community photo wall"}>
        {near && lanes.map((lanePhotos, laneIndex) => (
          <PhotoLane
            zh={zh}
            photos={lanePhotos}
            assetBase={assetBase}
            direction={laneIndex % 2 === 0 ? "left" : "right"}
            laneIndex={laneIndex}
            onOpen={openPhoto}
            key={`lane-${laneIndex + 1}`}
          />
        ))}
      </div>

      <footer className="photo-museum__footer">
        <span>{zh ? "每一张照片保持原始比例" : "Photos in their original proportions"}</span>
        <span>{zh ? "点击进入全屏浏览" : "Select a photo for full screen"}</span>
      </footer>

      {selectedPhoto && selectedIndex !== null && createPortal(
        <div
          className="photo-lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={`${zh ? "照片" : "Photo"} ${selectedIndex + 1} / ${orderedPhotos.length}`}
          ref={dialogRef}
        >
          <button className="photo-lightbox__backdrop" tabIndex={-1} type="button" onClick={closePhoto} aria-label={zh ? "关闭照片背景" : "Close photo"} />
          <header className="photo-lightbox__header">
            <div>
              <b>PHOTO MUSEUM</b>
              <span>{String(selectedIndex + 1).padStart(2, "0")} / {String(orderedPhotos.length).padStart(2, "0")}</span>
            </div>
            <button type="button" data-cm-dismiss="" onClick={closePhoto} ref={closeButtonRef}>
              {zh ? "关闭" : "Close"} <span aria-hidden="true">×</span>
            </button>
          </header>
          <figure onTouchStart={handleTouchStart} onTouchEnd={handleTouchEnd}>
            {failedPhotoId === selectedPhoto.id ? <p role="status">{zh ? "照片暂时无法显示，请切换其他照片或关闭。" : "Photo unavailable. Try another photo or close the viewer."}</p> : <img
              key={selectedPhoto.id}
              src={assetUrl(assetBase, selectedPhoto.fullPath)}
              alt={selectedPhoto.alt}
              width={selectedPhoto.width}
              height={selectedPhoto.height}
              onError={() => setFailedPhotoId(selectedPhoto.id)}
            />}
          </figure>
          <nav className="photo-lightbox__controls" aria-label={zh ? "照片切换" : "Photo navigation"}>
            <button type="button" onClick={() => movePhoto(-1)} aria-label={zh ? "上一张照片" : "Previous photo"}>← <span>{zh ? "上一张" : "Previous"}</span></button>
            <p>{selectedPhoto.alt}</p>
            <button type="button" onClick={() => movePhoto(1)} aria-label={zh ? "下一张照片" : "Next photo"}><span>{zh ? "下一张" : "Next"}</span> →</button>
          </nav>
        </div>, document.body,
      )}
    </div>
  );
}
