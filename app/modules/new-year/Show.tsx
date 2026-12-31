import { useState, useCallback } from "react";
import { ArrowRight, CaretRight, Play, TelevisionSimple } from "@phosphor-icons/react/ssr";
import { FilmPlayer } from "./Screening";
import { ZoneSwitch } from "./Celebration";
import { eventPath } from "./season";
import { films, topics, schedule, moment, eventClock, type Scene } from "./live-model";
import { Link } from "react-router";
export function screenUrl(zh: boolean, scene: Scene, host = false) {
  return eventPath + "?screen=" + scene + (zh ? "" : "&lang=en") + (host ? "&host=1" : "");
}
export function ToScreen({ zh, scene }: { zh: boolean; scene: Scene }) {
  return (
    <Link className="ny-link ny-big" to={screenUrl(zh, scene)}>
      <TelevisionSimple />
      {zh ? "大屏播放" : "TV mode"}
    </Link>
  );
}

export function Agenda({
  zh,
  now,
  tv = false,
  select,
  beijing,
  choose,
}: {
  zh: boolean;
  now: number;
  tv?: boolean;
  select?: (s: Scene) => void;
  beijing: boolean;
  choose: (v: boolean) => void;
}) {
  const active = moment(now);
  return (
    <div className="ny-times">
      <div className="ny-tools ny-bar">
        <h2>
          {tv
            ? zh
              ? "CMI 社区跨年庆典"
              : "CMI New Year’s Celebration"
            : zh
              ? "庆典日程"
              : "Celebration schedule"}
        </h2>
        <div className="ny-tools">
          <ZoneSwitch zh={zh} beijing={beijing} choose={choose} />
          <span className="ny-local">
            <i />
            {eventClock(now, beijing)}
          </span>
          {!tv && <ToScreen zh={zh} scene="schedule" />}
        </div>
      </div>
      <ol>
        {schedule.map((slot, i) => {
          const current = i === active;
          const target = tv && slot.target === "basket" ? "photos" : slot.target;
          return (
            <li key={slot.id} data-current={current} data-past={i < active}>
              <a
                href={"#" + target}
                onClick={
                  select
                    ? (e) => {
                        e.preventDefault();
                        select(target as Scene);
                      }
                    : undefined
                }
                aria-current={current ? "time" : undefined}
              >
                <div className="ny-hour">
                  <time dateTime={new Date(slot.at).toISOString()}>{eventClock(slot.at, beijing)}</time>
                  <small>
                    {current ? (zh ? "此刻" : "Now") : i === active + 1 ? (zh ? "下一场" : "Next") : null}
                  </small>
                </div>
                <div className="ny-track">
                  <i />
                </div>
                <span>
                  {slot.id === "midnight" && (
                    <span className="ny-next-year">{zh ? "1 月 1 日" : "1 Jan"} </span>
                  )}
                  {zh && tv
                    ? slot.summary.split("，").map((s, k) => (
                        <span key={k} className="ny-line">
                          {s}
                        </span>
                      ))
                    : zh
                      ? slot.summary
                      : slot.en}
                </span>
              </a>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function Cinema({ zh, tv = false }: { zh: boolean; tv?: boolean }) {
  const [pick, choose] = useState(0);
  const [active, play] = useState(false);
  const [continuous, setContinuous] = useState(true);
  const next = useCallback(
    () => choose((current) => (current === pick ? Math.min(current + 1, films.length - 1) : current)),
    [pick],
  );
  const film = films[pick];
  return (
    <div className="ny-cinema">
      <div className="ny-tools ny-bar">
        <h2>{zh ? "2026 年度混剪" : "2026 in film"}</h2>
        {!tv && <ToScreen zh={zh} scene="cinema" />}
      </div>
      <div className="ny-projection">
        <div>
          {active ? (
            <FilmPlayer
              index={pick}
              zh={zh}
              close={() => play(false)}
              playlist={{
                continuous,
                toggle: () => setContinuous((v) => !v),
                next: pick < films.length - 1 ? next : undefined,
              }}
            />
          ) : (
            <button className="ny-marquee" onClick={() => play(true)}>
              <span className="ny-eyebrow">
                {film.source}　 /　{film.source === "Bilibili" ? "中文" : "YouTube"}
              </span>
              <span className="ny-roll" aria-hidden>
                20<i>26</i>
              </span>
              <strong>{zh ? film.title : film.en}</strong>
              <span className="ny-play">
                <Play weight="fill" />
                {zh ? "开始放映" : "Play film"}
              </span>
            </button>
          )}
          <p className="ny-film-prompt">
            <span className="ny-unit">{zh ? "看完聊聊" : "After the film"}</span> <ArrowRight />{" "}
            {topics[film.prompt][zh ? 0 : 1]}
          </p>
        </div>
        <ol>
          {films.map((f, i) => (
            <li key={f.id}>
              <button
                aria-pressed={i === pick}
                onClick={() => {
                  choose(i);
                  play(true);
                }}
              >
                <small>0{i + 1}</small>
                <span>
                  {zh ? f.title : f.en}
                  <em>
                    {f.source}
                    {f.source === "Bilibili" ? " · 中文" : " · YouTube"}
                  </em>
                </span>
                {pick === i ? <Play weight="fill" /> : <CaretRight />}
              </button>
            </li>
          ))}
        </ol>
      </div>
      {!tv && (
        <p className="ny-muted">
          {zh
            ? "点选后加载第三方播放器。部分新闻镜头涉及战争或灾害，请按现场观众选择。"
            : "Selecting a film loads the external player. Some news footage includes war or disasters."}
        </p>
      )}
    </div>
  );
}
