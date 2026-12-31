import { useEffect, useRef } from "react";
import { ArrowSquareOut, SkipForward, X } from "@phosphor-icons/react/ssr";
import { films, videoUrl } from "./live-model";
import { filmEnded, playerUrl } from "./film-events";

type Props = {
  zh: boolean;
  index: number;
  close: () => void;
  playlist?: { continuous: boolean; toggle: () => void; next?: () => void };
};

export function FilmPlayer({ zh, index, close, playlist }: Props) {
  const film = films[index];
  const ref = useRef<HTMLIFrameElement>(null);
  const url = playerUrl(film.id, typeof location === "undefined" ? "" : location.origin, !!playlist);
  const { continuous, next } = playlist ?? {};
  useEffect(() => {
    const frame = ref.current;
    if (!frame || !continuous || !next) return;
    const origin = new URL(url).origin;
    let done = false,
      attempts = 0,
      timer = 0;
    // Only speak to this player. The third-party player runs in its own frame.
    function subscribe() {
      if (!frame || film.id.startsWith("BV") || done) return;
      const target = frame.contentWindow;
      target?.postMessage(JSON.stringify({ event: "listening", id: index + 1, channel: "widget" }), origin);
      target?.postMessage(
        JSON.stringify({
          event: "command",
          func: "addEventListener",
          args: ["onStateChange"],
          id: index + 1,
          channel: "widget",
        }),
        origin,
      );
      window.clearTimeout(timer);
      if (++attempts < 15) timer = window.setTimeout(subscribe, 650);
    }
    function notice(e: MessageEvent) {
      if (done || e.source !== frame?.contentWindow || e.origin !== origin || !next) return;
      if (!filmEnded(film.id, e.data)) return;
      done = true;
      next();
    }
    window.addEventListener("message", notice);
    frame.addEventListener("load", subscribe);
    subscribe();
    return () => {
      done = true;
      window.clearTimeout(timer);
      window.removeEventListener("message", notice);
      frame.removeEventListener("load", subscribe);
    };
  }, [continuous, film.id, index, next, url]);
  return (
    <div className="ny-film-player" data-film={film.id} data-continuous={continuous}>
      <iframe
        ref={ref}
        key={film.id}
        title={zh ? film.title : film.en}
        referrerPolicy="strict-origin-when-cross-origin"
        src={url}
        allow="autoplay; fullscreen; picture-in-picture; encrypted-media"
        allowFullScreen
      />
      <div className="ny-tools">
        <a className="ny-link" href={videoUrl(film.id, false)} target="_blank" rel="noreferrer">
          {zh ? "去原站" : "Source"}
          <ArrowSquareOut />
        </a>
        {playlist && (
          <div className="ny-sequence">
            <button type="button" role="switch" aria-checked={continuous} onClick={playlist.toggle}>
              <i aria-hidden="true" />
              {zh ? "自动连播" : "Autoplay"}
            </button>
            {!!next && (
              <button
                type="button"
                className="ny-skip"
                onClick={next}
                title={zh ? films[index + 1].title : films[index + 1].en}
              >
                <SkipForward weight="fill" />
                {zh ? "下一部" : "Next"}
              </button>
            )}
          </div>
        )}
        <button className="ny-link" onClick={close} aria-label={zh ? "收起视频" : "Close video"}>
          <X />
          {zh ? "收起" : "Close"}
        </button>
      </div>
    </div>
  );
}
