import { useEffect, useRef, useState, type ReactNode } from "react";
import type { EventMuseumPoster } from "../activities/activity-catalog";
import type { PhotoRecord } from "../photo-museum/photo-catalog";

type Kind = "photo" | "event";
type Museum = (props: { zh: boolean; visible: boolean; near: boolean }) => ReactNode;

async function readCatalog<T>(key: "photos" | "posters", signal: AbortSignal): Promise<T[]> {
  const response = await fetch("/api/v1/" + key, { signal, cache: "no-store" });
  if (!response.ok) throw new Error("Archive unavailable");
  const data = (await response.json() as Record<string, unknown>)[key];
  if (!Array.isArray(data) || !data.length) throw new Error("Empty archive");
  return data;
}

async function loadMuseum(kind: Kind, signal: AbortSignal): Promise<Museum> {
  if (kind === "photo") {
    const [{ PhotoMuseum }, photos] = await Promise.all([
      import("../photo-museum/components/PhotoMuseum"),
      readCatalog<PhotoRecord>("photos", signal),
    ]);
    return ({ zh, visible, near }) =>
      <PhotoMuseum zh={zh} photos={photos} assetBase="" visible={visible} near={near} />;
  }
  const [{ CmiPosterWall }, posters] = await Promise.all([
    import("../poster-wall/components/CmiPosterWall.jsx"),
    readCatalog<EventMuseumPoster>("posters", signal),
    import("../poster-wall/components/cmi-poster-wall.css"),
  ]);
  return ({ zh, visible, near }) =>
    <CmiPosterWall windowed zh={zh} posters={posters} visible={visible} near={near}
      assetBase="https://assets.cmi.community/poster-wall/v1/posters/"
      height="100svh" showCommunityLinks={false} className="cmi-poster-wall--homepage" />;
}

// The anchor and the space it occupies exist in the initial HTML. Keep settings
// and the public index between visits, but unmount the moving tiles when far away.
export function HomeMuseum({ kind, zh }: { kind: Kind; zh: boolean }) {
  const anchor = useRef<HTMLElement>(null);
  const [near, setNear] = useState(false);
  const [visible, setVisible] = useState(false);
  const [museum, setMuseum] = useState<Museum>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const el = anchor.current!;
    let inView = false;
    const sync = () => setVisible(inView && !document.hidden);
    const proximity = new IntersectionObserver(entries => setNear(entries.at(-1)!.isIntersecting),
      { rootMargin: "220px 0px" });
    const visibility = new IntersectionObserver(entries => {
      inView = entries.at(-1)!.isIntersecting;
      sync();
    });
    proximity.observe(el);
    visibility.observe(el);
    document.addEventListener("visibilitychange", sync);
    return () => {
      proximity.disconnect();
      visibility.disconnect();
      document.removeEventListener("visibilitychange", sync);
    };
  }, []);

  useEffect(() => {
    if (!near || museum || failed) return;
    const request = new AbortController();
    const timeout = window.setTimeout(() => {
      request.abort();
      setFailed(true);
    }, 20000);
    void loadMuseum(kind, request.signal).then(render => {
      if (!request.signal.aborted) setMuseum(() => render);
    }).catch(() => {
      if (!request.signal.aborted) setFailed(true);
    }).finally(() => window.clearTimeout(timeout));
    return () => {
      window.clearTimeout(timeout);
      request.abort();
    };
  }, [near, museum, failed, kind]);

  const label = kind === "photo" ? (zh ? "照片馆" : "Photo Museum") : (zh ? "海报馆" : "Event Museum");
  return <section ref={anchor} className={`home-${kind}-section`} id={kind + "-museum"} aria-label={label}
    aria-busy={near && !museum && !failed} data-visible={visible}>
    {museum ? museum({ zh, visible, near }) :
      <div className="home-museum-unavailable" role="status">
        <p>{kind === "photo" ? "PHOTO MUSEUM" : "EVENT MUSEUM"}</p>
        <h2>{failed ? (zh ? label + "暂时无法连接" : "Archive temporarily unavailable") : label}</h2>
        {failed && <button type="button" onClick={() => setFailed(false)}>{zh ? "重新连接" : "Try again"}</button>}
        {!failed && near && <span>{zh ? "正在加载…" : "Loading…"}</span>}
        <noscript>{kind === "event" ? <a href="/archive/posters">{label}</a> :
          (zh ? "开启 JavaScript 浏览照片" : "Enable JavaScript to browse photos")}</noscript>
      </div>}
  </section>;
}
